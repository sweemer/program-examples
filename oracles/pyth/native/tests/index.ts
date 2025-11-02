import {
  Keypair,
  Connection,
  PublicKey,
  LAMPORTS_PER_SOL,
  SystemProgram,
  TransactionInstruction,
  Transaction,
  sendAndConfirmTransaction,
  AccountInfo,
} from '@solana/web3.js';
import { PriceUpdateV2, PriceMessage } from '@pythnetwork/pyth-solana-receiver-sdk';
import path from 'path';
import { homedir } from 'os';
import { readFileSync } from 'fs';

const PROGRAM_PATH = path.resolve(__dirname, '../program/target/deploy/');
const PROGRAM_SO_PATH = path.join(PROGRAM_PATH, 'pyth_native.so');
const PROGRAM_KEYPAIR_PATH = path.join(PROGRAM_PATH, 'pyth_native-keypair.json');

async function main() {
  console.log("Let's read a price feed...");

  // Establish connection to the cluster
  const connection = new Connection('http://127.0.0.1:8899', 'confirmed');

  // Payer account
  const payer = Keypair.fromSecretKey(
    Buffer.from(
      JSON.parse(
        readFileSync(path.join(homedir(), '.config', 'solana', 'id.json'), {
          encoding: 'utf-8',
        })
      )
    )
  );

  // Airdrop SOL to payer
  const airdropSignature = await connection.requestAirdrop(
    payer.publicKey,
    LAMPORTS_PER_SOL
  );
  await connection.confirmTransaction(airdropSignature);

  // Program keypair
  const programKeypair = Keypair.fromSecretKey(
    new Uint8Array(JSON.parse(readFileSync(PROGRAM_KEYPAIR_PATH, 'utf8')))
  );
  let programId: PublicKey = programKeypair.publicKey;

  // Create a dummy PriceUpdateV2 account
  const priceFeedId = '0xef0d8b614545449452e9f6d46236950d2a45f961aad3140de5b4236f446f2250';
  const priceMessage: PriceMessage = {
    feed_id: Buffer.from(priceFeedId.slice(2), 'hex'),
    price: 100,
    conf: 10,
    exponent: -2,
    publish_time: Date.now() / 1000,
    prev_publish_time: Date.now() / 1000 - 1,
    ema_price: 99,
    ema_conf: 9,
  };
  const priceUpdateV2: PriceUpdateV2 = {
    write_authority: payer.publicKey,
    verification_level: { full: {} },
    price_message: priceMessage,
    posted_slot: 1,
  };

  const priceUpdateAccount = Keypair.generate();
  const createAccountInstruction = SystemProgram.createAccount({
    fromPubkey: payer.publicKey,
    newAccountPubkey: priceUpdateAccount.publicKey,
    lamports: await connection.getMinimumBalanceForRentExemption(PriceUpdateV2.LEN),
    space: PriceUpdateV2.LEN,
    programId,
  });

  const transaction = new Transaction().add(createAccountInstruction);
  await sendAndConfirmTransaction(connection, transaction, [payer, priceUpdateAccount]);

  // Call the program
  const instruction = new TransactionInstruction({
    keys: [{ pubkey: priceUpdateAccount.publicKey, isSigner: false, isWritable: false }],
    programId,
    data: Buffer.alloc(0),
  });

  await sendAndConfirmTransaction(
    connection,
    new Transaction().add(instruction),
    [payer]
  );

  console.log('Price feed read successfully!');
}

main().then(
  () => process.exit(),
  (err) => {
    console.error(err);
    process.exit(-1);
  }
);
