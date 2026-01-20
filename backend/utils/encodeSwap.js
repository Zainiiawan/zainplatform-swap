let ethers;
try {
  ethers = require('ethers');
} catch (e) {
  ethers = null;
}

function encodeSwapCall(oneInchData) {
  if (!oneInchData || typeof oneInchData !== 'string') {
    throw new Error('Invalid 1inch calldata');
  }

  const SWAP_SELECTOR = '0x7c025200';
  const dataWithoutPrefix = oneInchData.startsWith('0x') ? oneInchData.slice(2) : oneInchData;
  const offset = '0000000000000000000000000000000000000000000000000000000000000020';
  const dataLengthBytes = dataWithoutPrefix.length / 2;
  const lengthHex = dataLengthBytes.toString(16);
  const length = '0'.repeat(64 - lengthHex.length) + lengthHex;
  const dataPadded = dataWithoutPrefix.padEnd(
    Math.ceil(dataWithoutPrefix.length / 64) * 64,
    '0'
  );

  return SWAP_SELECTOR + offset + length + dataPadded;
}

function encodeSwapCallEthers(oneInchData) {
  if (!oneInchData || typeof oneInchData !== 'string') {
    throw new Error('Invalid 1inch calldata');
  }

  if (!ethers) {
    return encodeSwapCall(oneInchData);
  }

  try {
    const bytesData = ethers.utils.arrayify(oneInchData);
    const abiCoder = new ethers.utils.AbiCoder();
    const encoded = abiCoder.encode(['bytes'], [bytesData]);
    const SWAP_SELECTOR = '0x7c025200';
    return SWAP_SELECTOR + encoded.slice(2);
  } catch (e) {
    return encodeSwapCall(oneInchData);
  }
}

module.exports = {
  encodeSwapCall,
  encodeSwapCallEthers
};
