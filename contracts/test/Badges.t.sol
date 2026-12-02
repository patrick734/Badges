// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {BadgeFeeVault} from "../src/BadgeFeeVault.sol";
import {Badges} from "../src/Badges.sol";

contract Coin is ERC20 {
    constructor() ERC20("Coin", "COIN") {
        _mint(msg.sender, 1e30);
    }
}

contract BadgesTest is Test {
    BadgeFeeVault vault;
    Badges badges;
    Coin coin;
    address owner = makeAddr("owner");
    address treasury = makeAddr("treasury");
    address issuer = makeAddr("issuer");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    uint256 constant FEE = 0.02 ether;
    uint16 constant CUT = 500;

    function setUp() public {
        vault = new BadgeFeeVault(owner, treasury);
        badges = new Badges(owner, payable(address(vault)), FEE, CUT);
        coin = new Coin();
        vm.deal(issuer, 10 ether);
        vm.deal(alice, 10 ether);
        vm.deal(bob, 10 ether);
    }

    function _new(Badges.Mode mode) internal pure returns (Badges.NewBadge memory b) {
        b.mode = mode;
        b.name = "Early user";
        b.description = "Used the app in week one";
        b.image = "ipfs://bafy/early.png";
    }

    function _create(Badges.NewBadge memory b) internal returns (uint256) {
        vm.prank(issuer);
        return badges.create{value: FEE}(b);
    }

    function test_issuedBadgeIsSoulbound() public {
        uint256 id = _create(_new(Badges.Mode.Issued));
        assertEq(address(vault).balance, FEE);
        address[] memory to = new address[](3);
        (to[0], to[1], to[2]) = (alice, bob, alice); // a repeat is skipped
        vm.prank(issuer);
        badges.issue(id, to);
        assertEq(badges.balanceOf(alice, id), 1);
        assertEq(badges.balanceOf(bob, id), 1);
        Badges.Badge memory b = badges.getBadge(id);
        assertEq(b.minted, 2);
        assertEq(b.holders, 2);

        vm.prank(alice);
        vm.expectRevert(Badges.Soulbound.selector);
        badges.safeTransferFrom(alice, bob, id, 1, "");
        vm.prank(alice);
        badges.setApprovalForAll(bob, true);
        vm.prank(bob);
        vm.expectRevert(Badges.Soulbound.selector);
        badges.safeTransferFrom(alice, bob, id, 1, "");

        vm.prank(alice);
        vm.expectRevert(Badges.IssueOnly.selector);
        badges.claim(id);
        vm.prank(bob);
        vm.expectRevert(Badges.NotIssuer.selector);
        badges.issue(id, to);
    }

    function test_openClaimWithPriceSplit() public {
        Badges.NewBadge memory n = _new(Badges.Mode.Open);
        n.price = 1 ether;
        n.maxSupply = 2;
        uint256 id = _create(n);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Badges.WrongValue.selector, 1 ether));
        badges.claim{value: 0.5 ether}(id);
        uint256 i0 = issuer.balance;
        vm.prank(alice);
        badges.claim{value: 1 ether}(id);
        assertEq(issuer.balance - i0, 0.95 ether);
        assertEq(address(vault).balance, FEE + 0.05 ether);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Badges.AlreadyHolds.selector, alice));
        badges.claim{value: 1 ether}(id);
        vm.prank(bob);
        badges.claim{value: 1 ether}(id);
        address carol = makeAddr("carol");
        vm.deal(carol, 1 ether);
        assertFalse(badges.canClaim(id, carol));
        vm.prank(carol);
        vm.expectRevert(Badges.SoldOut.selector);
        badges.claim{value: 1 ether}(id);
    }

    function test_holdersOnly() public {
        Badges.NewBadge memory n = _new(Badges.Mode.Holders);
        n.gateToken = address(coin);
        n.gateMin = 100e18;
        uint256 id = _create(n);
        coin.transfer(alice, 100e18);
        coin.transfer(bob, 99e18);
        assertTrue(badges.canClaim(id, alice));
        assertFalse(badges.canClaim(id, bob));
        vm.prank(bob);
        vm.expectRevert(Badges.NotEligible.selector);
        badges.claim(id);
        vm.prank(alice);
        badges.claim(id);
        assertEq(badges.balanceOf(alice, id), 1);
    }

    function test_claimWindowAndClose() public {
        Badges.NewBadge memory n = _new(Badges.Mode.Open);
        n.claimUntil = uint40(block.timestamp + 1 days);
        uint256 id = _create(n);
        vm.prank(alice);
        badges.claim(id);
        vm.warp(block.timestamp + 1 days);
        vm.prank(bob);
        vm.expectRevert(Badges.ClaimsOver.selector);
        badges.claim(id);

        uint256 id2 = _create(_new(Badges.Mode.Open));
        vm.prank(issuer);
        badges.closeClaims(id2);
        vm.prank(bob);
        vm.expectRevert(Badges.ClaimsOver.selector);
        badges.claim(id2);
        address[] memory to = new address[](1);
        to[0] = bob;
        vm.prank(issuer);
        badges.issue(id2, to); // the issuer can still issue
        assertEq(badges.balanceOf(bob, id2), 1);
    }

    function test_revokeOnlyIfRevocable_dropAlways() public {
        uint256 fixedId = _create(_new(Badges.Mode.Open));
        Badges.NewBadge memory n = _new(Badges.Mode.Open);
        n.revocable = true;
        uint256 rev = _create(n);
        vm.startPrank(alice);
        badges.claim(fixedId);
        badges.claim(rev);
        vm.stopPrank();
        vm.prank(issuer);
        vm.expectRevert(Badges.NotRevocable.selector);
        badges.revoke(fixedId, alice);
        vm.prank(bob);
        vm.expectRevert(Badges.NotIssuer.selector);
        badges.revoke(rev, alice);
        vm.prank(issuer);
        badges.revoke(rev, alice);
        assertEq(badges.balanceOf(alice, rev), 0);
        assertEq(badges.getBadge(rev).holders, 0);
        vm.prank(alice);
        badges.drop(fixedId);
        assertEq(badges.balanceOf(alice, fixedId), 0);
        assertEq(badges.getBadge(fixedId).minted, 1);
        vm.prank(alice);
        vm.expectRevert(Badges.NotHeld.selector);
        badges.drop(fixedId);
        assertEq(badges.badgesReceived(alice).length, 2);
    }

    function test_createValidation() public {
        Badges.NewBadge memory n = _new(Badges.Mode.Issued);
        vm.startPrank(issuer);
        vm.expectRevert(abi.encodeWithSelector(Badges.WrongValue.selector, FEE));
        badges.create(n);
        n.price = 1;
        vm.expectRevert(Badges.BadBadge.selector); // issued badges have no price
        badges.create{value: FEE}(n);
        n = _new(Badges.Mode.Holders);
        vm.expectRevert(Badges.BadBadge.selector); // holders mode needs a token
        badges.create{value: FEE}(n);
        n = _new(Badges.Mode.Open);
        n.gateToken = address(coin);
        vm.expectRevert(Badges.BadBadge.selector); // only holders mode takes a token
        badges.create{value: FEE}(n);
        n = _new(Badges.Mode.Open);
        n.name = "";
        vm.expectRevert(Badges.BadText.selector);
        badges.create{value: FEE}(n);
        n = _new(Badges.Mode.Open);
        n.claimUntil = uint40(block.timestamp);
        vm.expectRevert(Badges.BadBadge.selector);
        badges.create{value: FEE}(n);
        vm.stopPrank();
    }

    function test_uriIsEscapedJson() public {
        Badges.NewBadge memory n = _new(Badges.Mode.Open);
        n.name = 'Say "hi"';
        n.description = "back\\slash\nnewline";
        uint256 id = _create(n);
        string memory u = badges.uri(id);
        bytes memory prefix = bytes("data:application/json;base64,");
        bytes memory all = bytes(u);
        bytes memory b64 = new bytes(all.length - prefix.length);
        for (uint256 i; i < b64.length; ++i) {
            b64[i] = all[i + prefix.length];
        }
        assertEq(
            string(b64),
            Base64.encode(
                abi.encodePacked(
                    '{"name":"Say \\"hi\\"","description":"back\\\\slashnewline","image":"ipfs://bafy/early.png","attributes":[{"trait_type":"Issuer","value":"',
                    vm.toLowercase(vm.toString(issuer)),
                    '"},{"trait_type":"Soulbound","value":"yes"}]}'
                )
            )
        );
    }

    function test_issuerHandOverAndSettings() public {
        uint256 id = _create(_new(Badges.Mode.Issued));
        vm.prank(issuer);
        badges.setIssuer(id, bob);
        address[] memory to = new address[](1);
        to[0] = alice;
        vm.prank(issuer);
        vm.expectRevert(Badges.NotIssuer.selector);
        badges.issue(id, to);
        vm.prank(bob);
        badges.issue(id, to);
        assertEq(badges.badgesBy(bob)[0], id);
        vm.prank(owner);
        vm.expectRevert(Badges.InvalidConfig.selector);
        badges.setSettings(FEE, 1001);
        vm.prank(alice);
        vm.expectRevert();
        badges.setSettings(0, 0);
        vault.withdraw();
        assertEq(treasury.balance, FEE);
    }

    /// Whatever the price and number of claimers, the HYPE adds up and supply never goes over the cap.
    function testFuzz_claims(uint96 price, uint8 cap, uint8 claimers) public {
        price = uint96(bound(price, 0, 5 ether));
        cap = uint8(bound(cap, 1, 20));
        claimers = uint8(bound(claimers, 1, 25));
        Badges.NewBadge memory n = _new(Badges.Mode.Open);
        n.price = price;
        n.maxSupply = cap;
        uint256 id = _create(n);
        uint256 i0 = issuer.balance;
        uint256 v0 = address(vault).balance;
        uint256 ok;
        for (uint256 i; i < claimers; ++i) {
            address a = address(uint160(0x1000 + i));
            vm.deal(a, price);
            vm.prank(a);
            try badges.claim{value: price}(id) {
                ++ok;
            } catch {}
        }
        assertEq(ok, claimers < cap ? claimers : cap);
        assertEq(badges.getBadge(id).minted, ok);
        assertEq((issuer.balance - i0) + (address(vault).balance - v0), ok * price);
        assertEq(address(badges).balance, 0);
    }
}
