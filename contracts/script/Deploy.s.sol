// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {BadgeFeeVault} from "../src/BadgeFeeVault.sol";
import {Badges} from "../src/Badges.sol";

/**
 * Deploys Badges on Elysium mainnet: the fee vault and the badges contract. The fee defaults to 0.02 HYPE per new badge
 * and the cut to 5% of paid claims.
 *
 *   forge script script/Deploy.s.sol --rpc-url <elysium rpc> --broadcast --account <keystore>
 */
contract Deploy is Script {
    function run() external returns (BadgeFeeVault vault, Badges badges) {
        if (block.chainid != 99901 && !vm.envOr("ALLOW_OTHER_CHAIN", false)) {
            revert("Not Elysium mainnet (chain 99901)");
        }
        vm.startBroadcast();
        address owner = vm.envOr("OWNER", msg.sender);
        address treasury = vm.envOr("TREASURY", owner);
        vault = new BadgeFeeVault(owner, treasury);
        badges = new Badges(
            owner,
            payable(address(vault)),
            vm.envOr("CREATE_FEE", uint256(0.02 ether)),
            uint16(vm.envOr("CUT_BPS", uint256(500)))
        );
        vm.stopBroadcast();
        console2.log("BadgeFeeVault:", address(vault));
        console2.log("Badges:       ", address(badges));
        console2.log("Owner:", owner, "Treasury:", treasury);
        console2.log("Deployed at block (approx):", block.number);
    }
}
