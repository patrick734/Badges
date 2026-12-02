// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/**
 * @title Badges
 * @notice Soulbound badges: an ERC-1155 collection where every token id is a badge someone created, and badges can't
 *         be transferred. A wallet holds at most one of each badge. Projects use them for holders, early users,
 *         contributors and event attendees.
 *
 *         The creator (issuer) picks how the badge is given out:
 *          - `Issued`: only the issuer hands it out, to up to `MAX_ISSUE` wallets per transaction.
 *          - `Open`: anyone can claim one.
 *          - `Holders`: anyone holding at least `gateMin` of `gateToken` when they claim can claim one.
 *         Claims can be limited by a maximum supply and a closing time, and can cost a price in HYPE: the issuer gets
 *         it, minus a cut (`cutBps`) that goes to the fee vault. The issuer can always issue directly as well.
 *
 *         A holder can drop a badge they don't want. If the issuer made the badge revocable when creating it, the
 *         issuer can take it back from a wallet; otherwise nobody but the holder can remove it. Metadata (name,
 *         description, image) is served on-chain by `uri(id)` as JSON.
 *
 *         A flat fee in HYPE per new badge goes to the fee vault. The owner can change that fee and the cut within
 *         their caps, and nothing else.
 */
contract Badges is ERC1155, Ownable2Step, ReentrancyGuard {
    uint256 public constant MAX_FEE = 1 ether;
    uint16 public constant MAX_CUT_BPS = 1000;
    uint256 public constant MAX_ISSUE = 200;
    uint256 public constant MAX_NAME = 60;
    uint256 public constant MAX_DESCRIPTION = 500;
    uint256 public constant MAX_IMAGE = 300;

    enum Mode {
        Issued,
        Open,
        Holders
    }

    struct Badge {
        address issuer;
        Mode mode;
        bool revocable;
        bool closed;
        uint40 createdAt;
        /// @notice Claims close at this time (0 = no closing time).
        uint40 claimUntil;
        /// @notice Most badges that can exist (0 = no limit). Counts issued and claimed ones.
        uint32 maxSupply;
        uint32 minted;
        /// @notice Badges currently held (minted minus dropped and revoked).
        uint32 holders;
        address gateToken;
        uint256 gateMin;
        /// @notice HYPE to claim (0 = free). Issuing directly is always free.
        uint256 price;
        string name;
        string description;
        string image;
    }

    struct NewBadge {
        Mode mode;
        bool revocable;
        uint40 claimUntil;
        uint32 maxSupply;
        address gateToken;
        uint256 gateMin;
        uint256 price;
        string name;
        string description;
        string image;
    }

    address payable public immutable feeVault;
    uint256 public fee;
    uint16 public cutBps;
    Badge[] private _badges;
    mapping(address => uint256[]) private _byIssuer;
    mapping(address => uint256[]) private _received;

    event BadgeCreated(uint256 indexed id, address indexed issuer, Mode mode, string name);
    event Claimed(uint256 indexed id, address indexed holder, uint256 paid);
    event Issued(uint256 indexed id, address indexed holder);
    event Revoked(uint256 indexed id, address indexed holder);
    event Dropped(uint256 indexed id, address indexed holder);
    event ClaimsClosed(uint256 indexed id);
    event IssuerChanged(uint256 indexed id, address indexed issuer);
    event SettingsSet(uint256 fee, uint16 cutBps);

    error InvalidConfig();
    error BadBadge();
    error BadText();
    error WrongValue(uint256 expected);
    error NotIssuer();
    error IssueOnly();
    error ClaimsOver();
    error SoldOut();
    error AlreadyHolds(address holder);
    error NotEligible();
    error NotHeld();
    error NotRevocable();
    error Soulbound();
    error TooMany();
    error TransferFailed();

    constructor(address owner_, address payable feeVault_, uint256 fee_, uint16 cutBps_) ERC1155("") Ownable(owner_) {
        if (feeVault_ == address(0)) revert InvalidConfig();
        feeVault = feeVault_;
        _set(fee_, cutBps_);
    }

    // ----------------------------------------------------------------- issuer

    /// @notice Creates a badge. Send the creation fee.
    function create(NewBadge calldata b) external payable nonReentrant returns (uint256 id) {
        if (msg.value != fee) revert WrongValue(fee);
        uint256 n = bytes(b.name).length;
        if (
            n == 0 || n > MAX_NAME || bytes(b.description).length > MAX_DESCRIPTION || bytes(b.image).length > MAX_IMAGE
        ) revert BadText();
        if (b.claimUntil != 0 && b.claimUntil <= block.timestamp) revert BadBadge();
        if (b.mode == Mode.Holders
                ? (b.gateToken == address(0) || b.gateMin == 0)
                : (b.gateToken != address(0) || b.gateMin != 0)) revert BadBadge();
        if (b.mode == Mode.Issued && (b.price != 0 || b.claimUntil != 0)) revert BadBadge();
        id = _badges.length;
        Badge storage s = _badges.push();
        s.issuer = msg.sender;
        s.mode = b.mode;
        s.revocable = b.revocable;
        s.createdAt = uint40(block.timestamp);
        s.claimUntil = b.claimUntil;
        s.maxSupply = b.maxSupply;
        s.gateToken = b.gateToken;
        s.gateMin = b.gateMin;
        s.price = b.price;
        s.name = b.name;
        s.description = b.description;
        s.image = b.image;
        _byIssuer[msg.sender].push(id);
        if (fee != 0) _send(feeVault, fee);
        emit BadgeCreated(id, msg.sender, b.mode, b.name);
    }

    /// @notice Gives the badge to each wallet in `to` (issuer only, any mode). Wallets that already hold it are skipped.
    function issue(uint256 id, address[] calldata to) external {
        Badge storage b = _badge(id);
        if (msg.sender != b.issuer) revert NotIssuer();
        if (to.length == 0 || to.length > MAX_ISSUE) revert TooMany();
        for (uint256 i; i < to.length; ++i) {
            address a = to[i];
            if (a == address(0) || balanceOf(a, id) != 0) continue;
            _give(b, id, a);
            emit Issued(id, a);
        }
    }

    /// @notice Takes a badge back from a wallet. Only for badges created as revocable.
    function revoke(uint256 id, address holder) external {
        Badge storage b = _badge(id);
        if (msg.sender != b.issuer) revert NotIssuer();
        if (!b.revocable) revert NotRevocable();
        if (balanceOf(holder, id) == 0) revert NotHeld();
        --b.holders;
        _burn(holder, id, 1);
        emit Revoked(id, holder);
    }

    /// @notice Stops claims for good (the issuer can still issue directly).
    function closeClaims(uint256 id) external {
        Badge storage b = _badge(id);
        if (msg.sender != b.issuer) revert NotIssuer();
        b.closed = true;
        emit ClaimsClosed(id);
    }

    /// @notice Hands the badge's issuer role to another wallet.
    function setIssuer(uint256 id, address issuer) external {
        Badge storage b = _badge(id);
        if (msg.sender != b.issuer) revert NotIssuer();
        if (issuer == address(0)) revert BadBadge();
        b.issuer = issuer;
        _byIssuer[issuer].push(id);
        emit IssuerChanged(id, issuer);
    }

    // ----------------------------------------------------------------- holder

    /// @notice Claims a badge (Open or Holders mode). Send its price in HYPE.
    function claim(uint256 id) external payable nonReentrant {
        Badge storage b = _badge(id);
        if (b.mode == Mode.Issued) revert IssueOnly();
        if (b.closed || (b.claimUntil != 0 && block.timestamp >= b.claimUntil)) revert ClaimsOver();
        if (msg.value != b.price) revert WrongValue(b.price);
        if (balanceOf(msg.sender, id) != 0) revert AlreadyHolds(msg.sender);
        if (b.mode == Mode.Holders && IERC20(b.gateToken).balanceOf(msg.sender) < b.gateMin) revert NotEligible();
        _give(b, id, msg.sender);
        if (b.price != 0) {
            uint256 cut = (b.price * cutBps) / 10_000;
            if (cut != 0) _send(feeVault, cut);
            _send(b.issuer, b.price - cut);
        }
        emit Claimed(id, msg.sender, b.price);
    }

    /// @notice Removes a badge from your own wallet.
    function drop(uint256 id) external {
        Badge storage b = _badge(id);
        if (balanceOf(msg.sender, id) == 0) revert NotHeld();
        --b.holders;
        _burn(msg.sender, id, 1);
        emit Dropped(id, msg.sender);
    }

    // ------------------------------------------------------------------ views

    function badgeCount() external view returns (uint256) {
        return _badges.length;
    }

    function getBadge(uint256 id) external view returns (Badge memory) {
        return _badges[id];
    }

    /// @notice Badges created by (or handed to as issuer) this wallet.
    function badgesBy(address issuer) external view returns (uint256[] memory) {
        return _byIssuer[issuer];
    }

    /// @notice Every badge this wallet has received (check `balanceOf` for ones still held).
    function badgesReceived(address a) external view returns (uint256[] memory) {
        return _received[a];
    }

    /// @notice Whether `a` could claim badge `id` right now (ignoring the price).
    function canClaim(uint256 id, address a) external view returns (bool) {
        Badge storage b = _badges[id];
        if (b.mode == Mode.Issued || b.closed || (b.claimUntil != 0 && block.timestamp >= b.claimUntil)) return false;
        if (b.maxSupply != 0 && b.minted >= b.maxSupply) return false;
        if (balanceOf(a, id) != 0) return false;
        return b.mode != Mode.Holders || IERC20(b.gateToken).balanceOf(a) >= b.gateMin;
    }

    /// @notice The badge's metadata as an on-chain JSON data URI, for wallets and explorers.
    function uri(uint256 id) public view override returns (string memory) {
        Badge storage b = _badges[id];
        bytes memory json = abi.encodePacked(
            '{"name":"',
            _escape(b.name),
            '","description":"',
            _escape(b.description),
            '","image":"',
            _escape(b.image),
            '","attributes":[{"trait_type":"Issuer","value":"',
            Strings.toHexString(b.issuer),
            '"},{"trait_type":"Soulbound","value":"yes"}]}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    function setSettings(uint256 fee_, uint16 cutBps_) external onlyOwner {
        _set(fee_, cutBps_);
    }

    // --------------------------------------------------------------- internal

    function _set(uint256 fee_, uint16 cutBps_) private {
        if (fee_ > MAX_FEE || cutBps_ > MAX_CUT_BPS) revert InvalidConfig();
        fee = fee_;
        cutBps = cutBps_;
        emit SettingsSet(fee_, cutBps_);
    }

    function _badge(uint256 id) private view returns (Badge storage) {
        if (id >= _badges.length) revert BadBadge();
        return _badges[id];
    }

    function _give(Badge storage b, uint256 id, address to) private {
        if (b.maxSupply != 0 && b.minted >= b.maxSupply) revert SoldOut();
        ++b.minted;
        ++b.holders;
        _received[to].push(id);
        // Minting to a contract calls its onERC1155Received; a contract that rejects badges just can't hold one.
        _mint(to, id, 1, "");
    }

    /// @dev Soulbound: badges can be minted and burned, never moved between wallets.
    function _update(address from, address to, uint256[] memory ids, uint256[] memory values) internal override {
        if (from != address(0) && to != address(0)) revert Soulbound();
        super._update(from, to, ids, values);
    }

    function _send(address to, uint256 amount) private {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    /// @dev Escapes `"` and `\` and drops control characters, so user text can't break the JSON.
    function _escape(string memory s) private pure returns (bytes memory out) {
        bytes memory b = bytes(s);
        out = new bytes(b.length * 2);
        uint256 n;
        for (uint256 i; i < b.length; ++i) {
            bytes1 c = b[i];
            if (c == '"' || c == "\\") {
                out[n++] = "\\";
                out[n++] = c;
            } else if (uint8(c) >= 0x20) {
                out[n++] = c;
            }
        }
        assembly {
            mstore(out, n)
        }
    }
}
