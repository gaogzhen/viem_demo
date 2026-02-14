import dotenv from 'dotenv'
import path from 'path'
import KeystoreUtils from '@/utils/keystore_utils'

dotenv.config()

async function demo(): Promise<void> {
  try {
    const privateKey = process.env.PRIVATE_KEY
    const password = process.env.KEYSTORE_PASSWORD
    if (!privateKey || !password) {
      throw new Error('Private key or password is not set')
    }

    const keystorePath = path.join(process.cwd(), '.keys', 'keystore.json')

    const keystore = await KeystoreUtils.encryptPrivateKey(privateKey, password)
    await KeystoreUtils.saveKeystore(keystore, keystorePath)

    const loadedKeystore = await KeystoreUtils.loadKeystore(keystorePath)
    const decryptedPrivateKey = await KeystoreUtils.decryptPrivateKey(loadedKeystore, password)

    console.log('Decrypted private key:', decryptedPrivateKey)
    console.log('私钥是否一致:', privateKey === decryptedPrivateKey)
  } catch (error) {
    console.error('Failed to demo:', error)
    throw error
  }
}

demo()
