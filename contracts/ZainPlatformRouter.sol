// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;


interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}


/// @title ZainPlatformRouter
/// @author Zain Platform
/// @notice Fee & accounting router designed to work WITH 1inch (not against it)
/// @dev Swap execution is intentionally delegated to EOA to avoid aggregator reverts
contract ZainPlatformRouter {

    address public owner;
    address public feeReceiver;
    bool public paused;

    uint256 public constant FEE_BPS = 30; // 0.30%
    uint256 public constant BPS_DENOMINATOR = 10_000;


    event FeePaid(
        address indexed user,
        address indexed token,
        uint256 amount
    );

    event OwnershipTransferred(address indexed oldOwner, address indexed newOwner);
    event Paused();
    event Unpaused();
    error NotOwner();
    error PausedError();
    error ZeroAddress();
    error FeeTransferFailed();
    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert PausedError();
        _;
    }
    constructor(address _feeReceiver) {
        if (_feeReceiver == address(0)) revert ZeroAddress();

        owner = msg.sender;
        feeReceiver = _feeReceiver;

        emit OwnershipTransferred(address(0), msg.sender);
    }
    /// @notice Pays protocol fee AFTER a successful 1inch swap
    /// @dev Swap MUST be executed directly via 1inch by the user
    /// @param token Output token user received from 1inch
    /// @param amountReceived Total output amount from swap
    function payFee(
        address token,
        uint256 amountReceived
    )
        external
        whenNotPaused
    {
        uint256 feeAmount =
            (amountReceived * FEE_BPS) / BPS_DENOMINATOR;

        if (
            !IERC20(token).transferFrom(
                msg.sender,
                feeReceiver,
                feeAmount
            )
        ) revert FeeTransferFailed();

        emit FeePaid(msg.sender, token, feeAmount);
    }

    function pause() external onlyOwner {
        paused = true;
        emit Paused();
    }

    function unpause() external onlyOwner {
        paused = false;
        emit Unpaused();
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();

        address oldOwner = owner;
        owner = newOwner;

        emit OwnershipTransferred(oldOwner, newOwner);
    }
}
