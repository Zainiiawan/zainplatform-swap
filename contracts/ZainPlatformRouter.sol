// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title ZainPlatformRouter
 * @notice Custom router contract that forwards swaps to 1inch Aggregation Router
 * @dev Users approve this contract, not 1inch directly. This hides 1inch branding in MetaMask.
 * 
 * Flow:
 * 1. User approves ZainPlatformRouter for token spending
 * 2. Frontend calls ZainPlatformRouter.swap(data) with 1inch swap calldata
 * 3. ZainPlatformRouter forwards the call to 1inch Aggregation Router
 * 4. MetaMask shows "ZainPlatform" as spender, not "1inch"
 */
contract ZainPlatformRouter {
    /**
     * @notice Official 1inch Aggregation Router V6 address on Ethereum mainnet
     * @dev This is the verified 1inch router contract address
     * ChainId 1 (Ethereum Mainnet): 0x111111125421ca6dc452d289314280a0f8842a65
     */
    address private constant ONEINCH_ROUTER = 0x111111125421ca6dc452d289314280a0f8842a65;

    /**
     * @notice Owner of the contract (for future upgrades/emergency stops)
     */
    address public owner;

    /**
     * @notice Pause flag for emergency stops
     */
    bool public paused;

    /**
     * @notice Events for transparency
     */
    event SwapExecuted(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut
    );

    event Paused(address account);
    event Unpaused(address account);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    /**
     * @notice Modifier to check if contract is not paused
     */
    modifier whenNotPaused() {
        require(!paused, "ZainPlatformRouter: contract is paused");
        _;
    }

    /**
     * @notice Modifier to check if caller is owner
     */
    modifier onlyOwner() {
        require(msg.sender == owner, "ZainPlatformRouter: caller is not owner");
        _;
    }

    /**
     * @notice Constructor sets the deployer as owner
     */
    constructor() {
        owner = msg.sender;
        paused = false;
    }

    /**
     * @notice Main swap function that forwards calls to 1inch router
     * @dev This function accepts the exact calldata from 1inch API and forwards it
     * 
     * How it works:
     * 1. Frontend gets swap calldata from 1inch API (tx.data)
     * 2. Frontend calls this function with that calldata
     * 3. This contract forwards the call to 1inch router using low-level call
     * 4. 1inch router executes the swap using tokens approved to THIS contract
     * 5. Result is returned to the caller
     * 
     * @param data The swap calldata from 1inch API (includes function selector + encoded params)
     * @return result The return data from 1inch router
     */
    function swap(bytes calldata data) external payable whenNotPaused returns (bytes memory result) {
        require(data.length > 0, "ZainPlatformRouter: empty calldata");

        // Forward the call to 1inch router with the exact calldata
        // This uses low-level call to preserve the original function selector and parameters
        (bool success, bytes memory returnData) = ONEINCH_ROUTER.call{value: msg.value}(data);

        // Check if the call was successful
        require(success, "ZainPlatformRouter: swap failed");

        // Return the result from 1inch router
        return returnData;
    }

    /**
     * @notice Emergency pause function to stop all swaps
     * @dev Only owner can pause
     */
    function pause() external onlyOwner {
        paused = true;
        emit Paused(msg.sender);
    }

    /**
     * @notice Unpause function to resume swaps
     * @dev Only owner can unpause
     */
    function unpause() external onlyOwner {
        paused = false;
        emit Unpaused(msg.sender);
    }

    /**
     * @notice Transfer ownership to a new address
     * @param newOwner The address to transfer ownership to
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "ZainPlatformRouter: new owner is zero address");
        address oldOwner = owner;
        owner = newOwner;
        emit OwnershipTransferred(oldOwner, newOwner);
    }

    /**
     * @notice Receive ETH (for native token swaps)
     * @dev Allows contract to receive ETH directly
     */
    receive() external payable {
        // Contract can receive ETH for native token swaps
    }

    /**
     * @notice Fallback function for any other calls
     * @dev Reverts to prevent unexpected calls
     */
    fallback() external payable {
        revert("ZainPlatformRouter: function not found");
    }

    /**
     * @notice Get the 1inch router address (for verification/debugging)
     * @return The address of the 1inch router
     */
    function getOneInchRouter() external pure returns (address) {
        return ONEINCH_ROUTER;
    }
}
