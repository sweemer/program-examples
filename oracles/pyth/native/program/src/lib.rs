use solana_program::{
    account_info::AccountInfo, entrypoint, entrypoint::ProgramResult, msg,
    program_error::ProgramError, pubkey::Pubkey,
};
use pyth_solana_receiver_sdk::price_update::PriceUpdateV2;

entrypoint!(process_instruction);

pub fn process_instruction(
    _program_id: &Pubkey,
    accounts: &[AccountInfo],
    _instruction_data: &[u8],
) -> ProgramResult {
    let price_update_account = &accounts[0];
    let price_update = PriceUpdateV2::try_from(&price_update_account.data.borrow())
        .map_err(|_| ProgramError::InvalidAccountData)?;

    msg!("Price feed id: {:?}", price_update.price_message.feed_id);
    msg!("Price: {:?}", price_update.price_message.price);
    msg!("Confidence: {:?}", price_update.price_message.conf);
    msg!("Exponent: {:?}", price_update.price_message.exponent);
    msg!("Publish Time: {:?}", price_update.price_message.publish_time);

    Ok(())
}
