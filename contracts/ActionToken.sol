// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;


import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

contract ActionToken is ERC20, ERC20Burnable, Pausable, Ownable {
    using SafeERC20 for IERC20;

    string public actionType;
    uint256 public constant FEE_BASIS_POINTS = 30; // 0.3%
    address public humanOSFeeRecipient;
    address public liquidityPool;


    constructor(string memory _actionType, address _humanOS)
        ERC20(
            string(abi.encodePacked("HumanOS-", _actionType)),
            string(abi.encodePacked("HOS-", _actionType))
        )
        Ownable(_humanOS) {
        actionType = _actionType;
        humanOSFeeRecipient = _humanOS; // Set HumanOS contract as fee recipient
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }


    // Set the liquidity pool address (called by HumanOS when pool is created)
    function setLiquidityPool(address _liquidityPool) external onlyOwner {
        require(_liquidityPool != address(0), "Invalid pool address");
        liquidityPool = _liquidityPool;
    }


    // Custom burn function for HumanOS to burn tokens from this contract
    function burnFromContract(uint256 amount) external onlyOwner {
        _burn(address(this), amount);
    }

    // Emergency pause/unpause functions
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // Update fee recipient address
    function setHumanOSFeeRecipient(address newRecipient) external onlyOwner {
        require(newRecipient != address(0), "Invalid address");
        humanOSFeeRecipient = newRecipient;
    }

    // Override transfers to charge 0.3% fee to HumanOS
    function transfer(address to, uint256 amount) public override whenNotPaused returns (bool) {
        if (to == humanOSFeeRecipient || msg.sender == owner()) {
            return super.transfer(to, amount);
        }

        uint256 fee = (amount * FEE_BASIS_POINTS) / 10000;
        if (fee > 0) {
            super.transfer(humanOSFeeRecipient, fee);
        }
        return super.transfer(to, amount - fee);
    }

    function transferFrom(address from, address to, uint256 amount) public override whenNotPaused returns (bool) {
        if (to == humanOSFeeRecipient || from == owner()) {
            return super.transferFrom(from, to, amount);
        }

        uint256 fee = (amount * FEE_BASIS_POINTS) / 10000;
        if (fee > 0) {
            super.transferFrom(from, humanOSFeeRecipient, fee);
        }
        return super.transferFrom(from, to, amount - fee);
    }
}
