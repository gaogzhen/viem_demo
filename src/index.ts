import {
  createPublicClient,
  createWalletClient,
  formatEther,
  getContract,
  http,
  parseEther,
  parseGwei,
  publicActions,
  parseEventLogs
} from 'viem'
import { foundry } from 'viem/chains'
import { privateKeyToAccount } from "viem/accounts"

import Counter_ABI from './abis/Counter.json' with { type: 'json' }
import ERC20_ABI from './abis/MyERC20.json' with { type: 'json' }

import dotenv from 'dotenv'

dotenv.config()

const COUNTER_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const ERC20_ADDRESS = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

const main = async () => {
  // 1. 创建公共客户端
  const publicClient = createPublicClient({
    chain: foundry,
    transport: http(process.env.RPC_URL!)
  }).extend(publicActions)

  const blockNumber = await publicClient.getBlockNumber()
  console.log('Block number:', blockNumber)

  // Get the balance of an address
  let balance = formatEther(await publicClient.getBalance({
    address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  }));

  console.log(`The balance of 0xf39 is ${balance}`);

  // 2. 创建钱包客户端
  const account = privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`)
  const walletClient = createWalletClient({
    account,
    chain: foundry,
    transport: http(process.env.RPC_URL)
  }).extend(publicActions)

  const walletAddresses = await walletClient.getAddresses()
  console.log('Wallet addresses:', walletAddresses)

  // send some ether to another address
  const toAddress = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
  const hash1 = await walletClient.sendTransaction({
    account,
    to: toAddress,
    value: parseEther("0.001"),
  })
  console.log('Transaction hash:', hash1)

  balance = formatEther(await publicClient.getBalance({
    address: toAddress,
  }));
  console.log(`The balance of ${toAddress} is ${balance}`)

  // 更多选项
  const hash2 = await walletClient.sendTransaction({
    account,
    gas: 21000n,  // 21000 是 gas 的默认值
    maxFeePerGas: parseGwei('20'), // 1 Gwei
    maxPriorityFeePerGas: parseGwei("2"), // 1 Gwei
    to: toAddress,
    value: parseEther('1'),
    // nonce: 1,
  })

  console.log(` 自定义 gas 和 nonce 的 transaction hash is ${hash2}`);

  // 3. ERC20合约
  const erc20Contract = getContract({
    address: ERC20_ADDRESS,
    abi: ERC20_ABI,
    client: {
      public: publicClient,
      wallet: walletClient
    }
  });
  // 4. 读取合约
  // 4.1 方法1
  const balance1 = BigInt(await erc20Contract.read.balanceOf([walletAddresses.toString()]) as string);
  console.log(`方法1 ${walletAddresses.toString()} 获取的余额是${balance1}`);
  // 2.4 方法2
  const balance2 = BigInt(await publicClient.readContract({
    address: ERC20_ADDRESS,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: [walletAddresses.toString()]
  }) as string);
  console.log(`方法2 ${walletAddresses.toString()} 获取的余额是${balance2}`);

  // 5. 合约转账
  const tx = await erc20Contract.write.transfer([toAddress, parseEther("100")]);

  // 等待交易被确认
  const receipt = await publicClient.waitForTransactionReceipt({ hash: tx });
  console.log(`交易状态: ${receipt.status === 'success' ? '成功' : '失败'}`);
  console.log(receipt.logs);

  // receipt中解析事件
  const transferLogs = await parseEventLogs({
    abi: ERC20_ABI,
    eventName: "Transfer",
    logs: receipt.logs
  });
  // 打印转账事件详情
  for (const log of transferLogs) {
    const eventLog = log as unknown as { eventName: string; args: { from: string; to: string; value: bigint } };
    if (eventLog.eventName === "Transfer") {
      console.log("转账事件详情：");
      console.log(`从: ${eventLog.args.from}`);
      console.log(`到: ${eventLog.args.to}`);
      console.log(`金额: ${formatEther(eventLog.args.value)}`);

    }
  }

  const balance3 = formatEther(BigInt(await erc20Contract.read.balanceOf([walletAddresses.toString()]) as string));
  console.log(`方法1 ${walletAddresses.toString()} 获取的余额是${balance3}`);

}


main()
