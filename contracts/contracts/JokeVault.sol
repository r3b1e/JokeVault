// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title JokeVault — Proof-of-Humor reward pool
/// @notice Donors fund a USDC pool; users whose joke the backend scores above the
///         threshold claim a fixed reward using an EIP-712 signature from the backend.
/// @dev The owner can rotate the signer and change the reward, but cannot withdraw funds.
contract JokeVault is EIP712, Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    bytes32 public constant CLAIM_TYPEHASH =
        keccak256("Claim(address user,uint256 score,uint256 nonce,uint256 expiry)");

    /// @notice A score must be strictly greater than this to be rewarded.
    uint256 public constant SCORE_THRESHOLD = 3;
    uint256 public constant MAX_SCORE = 5;

    IERC20 public immutable usdc;
    address public signer;
    uint256 public rewardAmount;

    mapping(address => bool) public hasClaimed;
    mapping(uint256 => bool) public usedNonces;

    event Funded(address indexed donor, uint256 amount);
    event Claimed(address indexed user, uint256 score, uint256 nonce, uint256 amount);
    event SignerUpdated(address indexed previousSigner, address indexed newSigner);
    event RewardAmountUpdated(uint256 previousAmount, uint256 newAmount);

    error ZeroAddress();
    error ZeroAmount();
    error InvalidScore();
    error ScoreTooLow();
    error SignatureExpired();
    error AlreadyClaimed();
    error NonceUsed();
    error InvalidSignature();
    error PoolEmpty();

    constructor(IERC20 usdc_, address signer_, uint256 rewardAmount_, address owner_)
        EIP712("JokeVault", "1")
        Ownable(owner_)
    {
        if (address(usdc_) == address(0) || signer_ == address(0)) revert ZeroAddress();
        if (rewardAmount_ == 0) revert ZeroAmount();
        usdc = usdc_;
        signer = signer_;
        rewardAmount = rewardAmount_;
    }

    /// @notice Donate `amount` USDC to the pool. Caller must approve first.
    function fund(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        emit Funded(msg.sender, amount);
    }

    /// @notice Claim the reward with a backend-signed score.
    function claim(uint256 score, uint256 nonce, uint256 expiry, bytes calldata signature)
        external
        nonReentrant
    {
        if (score == 0 || score > MAX_SCORE) revert InvalidScore();
        if (score <= SCORE_THRESHOLD) revert ScoreTooLow();
        if (block.timestamp > expiry) revert SignatureExpired();
        if (hasClaimed[msg.sender]) revert AlreadyClaimed();
        if (usedNonces[nonce]) revert NonceUsed();

        bytes32 structHash = keccak256(abi.encode(CLAIM_TYPEHASH, msg.sender, score, nonce, expiry));
        (address recovered, ECDSA.RecoverError err,) = ECDSA.tryRecover(_hashTypedDataV4(structHash), signature);
        if (err != ECDSA.RecoverError.NoError || recovered != signer) revert InvalidSignature();

        uint256 reward = rewardAmount;
        if (usdc.balanceOf(address(this)) < reward) revert PoolEmpty();

        hasClaimed[msg.sender] = true;
        usedNonces[nonce] = true;

        usdc.safeTransfer(msg.sender, reward);
        emit Claimed(msg.sender, score, nonce, reward);
    }

    /// @notice Current USDC held by the pool.
    function poolBalance() external view returns (uint256) {
        return usdc.balanceOf(address(this));
    }

    function setSigner(address newSigner) external onlyOwner {
        if (newSigner == address(0)) revert ZeroAddress();
        emit SignerUpdated(signer, newSigner);
        signer = newSigner;
    }

    function setRewardAmount(uint256 newAmount) external onlyOwner {
        if (newAmount == 0) revert ZeroAmount();
        emit RewardAmountUpdated(rewardAmount, newAmount);
        rewardAmount = newAmount;
    }
}
