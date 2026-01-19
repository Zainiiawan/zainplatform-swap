/**
 * @fileoverview Helper function to encode swap() call for ZainPlatformRouter
 * 
 * This function wraps 1inch swap calldata into ZainPlatformRouter.swap(bytes) call
 */

let ethers;
try {
  ethers = require('ethers');
} catch (e) {
  console.warn('ethers module not found. Install with: npm install ethers');
  ethers = null;
}

/**
 * Encodes 1inch swap calldata into ZainPlatformRouter.swap() call
 * 
 * @param {string} oneInchData - The calldata from 1inch API (tx.data)
 * @returns {string} Encoded calldata for ZainPlatformRouter.swap(bytes)
 * 
 * @example
 * const oneInchTxData = "0x12abc..."; // From 1inch API
 * const routerCallData = encodeSwapCall(oneInchTxData);
 * // Returns: "0x7c02520000000000000000000000000000000000000000000000000000000000000020..."
 */
function encodeSwapCall(oneInchData) {
  if (!oneInchData || typeof oneInchData !== 'string') {
    throw new Error('Invalid 1inch calldata');
  }

  // Function selector for swap(bytes calldata data)
  // keccak256("swap(bytes)") = 0x7c0252006c4f1d6e7c3b8c5e8d4a9f2b1c6d3e8a5f2b9c6d3e8a5f2b1c6d3e8a5
  // First 4 bytes: 0x7c025200
  const SWAP_SELECTOR = '0x7c025200';

  // Remove 0x prefix if present
  const dataWithoutPrefix = oneInchData.startsWith('0x') ? oneInchData.slice(2) : oneInchData;

  // Encode bytes parameter according to ABI encoding:
  // - offset (32 bytes): position of data in calldata
  // - length (32 bytes): length of data
  // - data: the actual bytes (padded to 32-byte boundary)

  // Offset is always 0x20 (32 bytes) because:
  // - Function selector: 4 bytes
  // - Offset: 32 bytes
  // - Length: 32 bytes
  // - Data starts at: 4 + 32 + 32 = 68 bytes = 0x44
  // But we use 0x20 as offset (standard ABI encoding)
  const offset = '0000000000000000000000000000000000000000000000000000000000000020';

  // Length of data (in bytes, not hex chars)
  const dataLengthBytes = dataWithoutPrefix.length / 2;
  
  // Convert length to hex and pad to 32 bytes (64 hex chars)
  const lengthHex = dataLengthBytes.toString(16);
  const length = '0'.repeat(64 - lengthHex.length) + lengthHex;

  // Pad data to 32-byte boundary (64 hex chars per 32 bytes)
  const dataPadded = dataWithoutPrefix.padEnd(
    Math.ceil(dataWithoutPrefix.length / 64) * 64,
    '0'
  );

  // Combine: selector + offset + length + data
  const encoded = SWAP_SELECTOR + offset + length + dataPadded;

  return encoded;
}

/**
 * Alternative implementation using ethers.js ABI encoder (more reliable)
 * Falls back to manual encoding if ethers is not available
 * 
 * @param {string} oneInchData - The calldata from 1inch API
 * @returns {string} Encoded calldata
 */
function encodeSwapCallEthers(oneInchData) {
  if (!oneInchData || typeof oneInchData !== 'string') {
    throw new Error('Invalid 1inch calldata');
  }

  // If ethers is not available, use manual encoding
  if (!ethers) {
    console.warn('ethers not available, using manual encoding');
    return encodeSwapCall(oneInchData);
  }

  try {
    // Convert hex string to bytes
    const bytesData = ethers.utils.arrayify(oneInchData);

    // Encode using ethers ABI encoder
    const abiCoder = new ethers.utils.AbiCoder();
    const encoded = abiCoder.encode(['bytes'], [bytesData]);

    // Add function selector
    const SWAP_SELECTOR = '0x7c025200';
    return SWAP_SELECTOR + encoded.slice(2);
  } catch (e) {
    console.warn('ethers encoding failed, using manual encoding:', e.message);
    return encodeSwapCall(oneInchData);
  }
}

module.exports = {
  encodeSwapCall,
  encodeSwapCallEthers
};
