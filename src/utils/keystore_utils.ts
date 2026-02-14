import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

/** Keystore 中 crypto 字段结构 */
export interface KeystoreCrypto {
  cipher: string
  cipherparams: { iv: string }
  ciphertext: string
  kdf: string
  kdfparams: {
    dklen: number
    n: number
    r: number
    p: number
    salt: string
  }
  mac: string
}

/** Keystore 文件结构（如 Ethereum 标准） */
export interface Keystore {
  crypto: KeystoreCrypto
  id: string
  version: number
}

class KeystoreUtils {
  /**
   * 加密私钥生成 keystore
   * @param privateKey - 私钥（0x 前缀）
   * @param password - 密码
   * @returns keystore 对象
   */
  static async encryptPrivateKey(privateKey: string, password: string): Promise<Keystore> {
    try {
      const salt = crypto.randomBytes(32)
      const derivedKey = crypto.scryptSync(password, salt, 32, { N: 8192, r: 8, p: 1 })
      const iv = crypto.randomBytes(16)
      const cipher = crypto.createCipheriv('aes-128-ctr', derivedKey.subarray(0, 16), iv)
      const privateKeyBuffer = cipher.update(Buffer.from(privateKey.slice(2), 'hex'))
      const ciphertext = Buffer.concat([privateKeyBuffer, cipher.final()])
      const mac = crypto.createHash('sha3-256')
        .update(Buffer.concat([derivedKey.subarray(16, 32), ciphertext]))
        .digest()
      const keystore: Keystore = {
        crypto: {
          cipher: 'aes-128-ctr',
          cipherparams: { iv: iv.toString('hex') },
          ciphertext: ciphertext.toString('hex'),
          kdf: 'scrypt',
          kdfparams: { dklen: 32, n: 8192, r: 8, p: 1, salt: salt.toString('hex') },
          mac: mac.toString('hex')
        },
        id: crypto.randomUUID(),
        version: 3
      }
      return keystore
    } catch (error) {
      console.error('Failed to encrypt private key:', error)
      throw error
    }
  }

  /**
   * 从 keystore 解密私钥
   * @param keystore - keystore 对象
   * @param password - 密码
   * @returns 私钥（0x 前缀）
   */
  static async decryptPrivateKey(keystore: Keystore, password: string): Promise<string> {
    try {
      const { crypto: cryptoData } = keystore
      const { cipherparams, ciphertext, kdfparams, mac } = cryptoData
      const { iv } = cipherparams
      const { salt } = kdfparams

      const derivedKey = crypto.scryptSync(
        password,
        Buffer.from(salt, 'hex'),
        kdfparams.dklen,
        { N: kdfparams.n, r: kdfparams.r, p: kdfparams.p }
      )
      const computedMac = crypto.createHash('sha3-256')
        .update(Buffer.concat([derivedKey.subarray(16, 32), Buffer.from(ciphertext, 'hex')]))
        .digest()
      if (computedMac.toString('hex') !== mac) {
        throw new Error('Invalid password or keystore file is corrupted')
      }
      const decipher = crypto.createDecipheriv(
        'aes-128-ctr',
        derivedKey.subarray(0, 16),
        Buffer.from(iv, 'hex')
      )
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(ciphertext, 'hex')),
        decipher.final()
      ])
      return '0x' + decrypted.toString('hex')
    } catch (error) {
      console.error('Failed to decrypt private key:', error)
      throw error
    }
  }

  /**
   * 保存 keystore 到文件
   * @param keystore - keystore 对象
   * @param filePath - 文件路径
   */
  static async saveKeystore(keystore: Keystore, filePath: string): Promise<void> {
    try {
      await fs.promises.mkdir(path.dirname(filePath), { recursive: true })
      await fs.promises.writeFile(filePath, JSON.stringify(keystore, null, 2), 'utf8')
    } catch (error) {
      console.error('Failed to save keystore:', error)
      throw error
    }
  }

  /**
   * 从文件加载 keystore
   * @param filePath - 文件路径
   * @returns keystore 对象
   */
  static async loadKeystore(filePath: string): Promise<Keystore> {
    try {
      const keystoreString = await fs.promises.readFile(filePath, 'utf8')
      return JSON.parse(keystoreString) as Keystore
    } catch (error) {
      console.error('Failed to load keystore:', error)
      throw error
    }
  }
}

export default KeystoreUtils
