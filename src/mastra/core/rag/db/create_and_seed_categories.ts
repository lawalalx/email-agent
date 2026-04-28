import "dotenv/config";
import { Pool } from 'pg';

export const INTERACTION_CATEGORIES = [
  {
    name: 'Enquiry',
    types: [
      'Account Enquiry',
      'Account Reactivation / Update',
      'E-Statement',
      'Diaspora Banking',
      'BVN',
      'Balance Enquiry',
      'Branch (Saturday Banking, Sort Code etc)',
      'Exchange Rate',
      'Savings',
      'Current',
      'KidsFirst / MeFirst / XploreFirst',
      'First Dorm Plus',
      'Subsidiary',
      'Asset / Appliance',
      'Account statement / Letter of Confirmation',
      'Personal',
      'First Business Account',
      'Overdraft',
      'Car loan',
      'LC',
      'FirstInstant / FirstInstant Plus',
      'First Domestic Transfer',
      'Cable TV Liens',
      'SMS / E-mail Blast',
      'NEFT / RTGS / FIP',
      'Dividend Warrant / Share',
      'Bank drafts / Bank cheques',
      'Mortgage / Home Loans',
      'Feeback',
      'Commendations/Feedback',
      'Campaigns (PLAS for shell staff, etc)'
    ]
  },
  {
    name: 'Complaints',
    types: [
      'POS Dispense error',
      'Failed Outward Transfer- FIRSTMOBILE',
      'Unauthorized Withdrawal',
      'Failed Outward Transfer- USSD',
      'Failed Outward Transfer- FIRSTONLINE',
      'Dispense Error : Remote On Us',
      'Dispense Error : Us On Us',
      'Dispense Error: Not On Us',
      'International Dispense Error',
      'Fraud Reporting',
      'Service Failure / ATM downtime',
      'Cash / Cheque deposit not posted',
      'Cheque Confirmation',
      'ATM Cardless (Quickteller / FirstMonie Cashout)',
      'ATM Bill payment',
      'ATM Cash deposit',
      'ATM Cash Transfer',
      'ATM Cash deposit',
      'Web Trasactions/First Checkout',
      'SOC Issues',
      'Charges',
      'USSD Top up/bill payments',
      'USSD Transfer',
      'USSD',
      'USSD Blacklist/Whitelist',
      'Online Banking Bill payment',
      'Online Banking Transfers',
      'Online Banking Transfers Menu Option',
      'Online Banking Top-up',
      'Online Banking signup',
      'Online Banking OTP',
      'Online Banking Password Reset',
      'Token Unlock /Synchronisation',
      'Token Activation / Deactivation',
      'Token Application',
      'Token Activation / Deactivation',
      'FirstMobile OTP',
      'FirstMobile Secret Question and Answer Reset',
      'FirstMobile Deactivation',
      'FirstMobile Bill Payment',
      'FirstMobile Topup',
      'FirstMobile Transfer',
      'First Advance',
      'First Credit',
      'FirstMonie',
      'FirstMonie Transfer',
      'FirstMonie PIN Reset',
      'FirstMonie Bill Payment',
      'FirstMonie Topup',
      'Agent Banking',
      'Agent Banking PIN Reset',
      'Agent Banking Transfers',
      'Agent Banking Topup',
      'Agent Banking Bill Payment',
      'Erroneous Transfer',
      'Sms \ E-mail-Alert',
      'Sms \ E-mail-Alert Activation',
      'Sms \ E-mail-Alert Deactivation',
      'Western Union / Moneygram / Ria / Transfast',
      'ForeignTransfers',
      'Naira Credit Card (VISA)',
      'Dollar Master Card',
      'Visa Gold Card',
      'Visa Gold Card Activation',
      'Visa Debit Card',
      'Visa Prepaid cards (Naira / Dollar)',
      'Naira Master Card',
      'Fixed Deposit/ Treasury Bills/Bonds',
      'Overdraft',
      'FirstMobile M-PIN Reset',
      'FirstMobile Secret Question and Answer Reset',
      'Secret Question Reset/Account Unlock',
      'Account Modification ( freeze / unfreeze / lien / linkage)',
      'Account Reactivation / Update',
      'Account Enquiry',
      'Account statement / Letter of Confirmation',
      'Diaspora Banking',
      'BVN',
      'Balance Enquiry',
      'Branch (Saturday Banking, Sort Code etc)',
      'Exchange Rate',
      'Savings',
      'Current',
      'KidsFirst / MeFirst / XploreFirst',
      'First Dorm Plus',
      'Subsidiary',
      'Asset / Appliance',
      'Personal',
      'First Business Account',
      'Overdraft',
      'Car loan',
      'LC',
      'FirstInstant / FirstInstant Plus',
      'First Domestic Transfer',
      'Cable TV Liens',
      'SMS / E-mail Blast',
      'NEFT / RTGS / FIP',
      'Dividend Warrant / Share',
      'Bank drafts / Bank cheques',
      'Mortgage / Home Loans',
      'Feeback',
      'Commendations/Feedback',
      'Campaigns (PLAS for shell staff, etc)'
    ]
  },
  {
    name: 'Request',
    types: [
      'Account Modification ( freeze / unfreeze / lien / linkage)',
      'Account Reactivation / Update',
      'FirstMobile Transfer',
      'First Advance',
      'First Credit',
      'FirstMonie',
      'FirstMonie Transfer',
      'FirstMonie PIN Reset',
      'FirstMonie Bill Payment',
      'FirstMonie Topup',
      'Agent Banking',
      'Agent Banking PIN Reset',
      'Agent Banking Transfers',
      'Agent Banking Topup',
      'Agent Banking Bill Payment',
      'Sms \ E-mail-Alert',
      'Sms \ E-mail-Alert Activation',
      'Sms \ E-mail-Alert Deactivation',
      'Western Union / Moneygram / Ria / Transfast',
      'ForeignTransfers',
      'Naira Credit Card (VISA)',
      'Dollar Master Card',
      'Visa Gold Card',
      'Visa Gold Card Activation',
      'Visa Debit Card',
      'Visa Prepaid cards (Naira / Dollar)',
      'Naira Master Card',
      'Fixed Deposit/ Treasury Bills/Bonds',
      'Overdraft',
      'FirstMobile M-PIN Reset',
      'FirstMobile Secret Question and Answer Reset',
      'Secret Question Reset/Account Unlock',
      'Account statement / Letter of Confirmation',
      'Diaspora Banking',
      'BVN',
      'Balance Enquiry',
      'Branch (Saturday Banking, Sort Code etc)',
      'Exchange Rate',
      'Savings',
      'Current',
      'KidsFirst / MeFirst / XploreFirst',
      'First Dorm Plus',
      'Subsidiary',
      'Asset / Appliance',
      'Personal',
      'First Business Account',
      'Overdraft',
      'Car loan',
      'LC',
      'FirstInstant / FirstInstant Plus',
      'First Domestic Transfer',
      'Cable TV Liens',
      'SMS / E-mail Blast',
      'NEFT / RTGS / FIP',
      'Dividend Warrant / Share',
      'Bank drafts / Bank cheques',
      'Mortgage / Home Loans',
      'Feeback',
      'Commendations/Feedback',
      'Campaigns (PLAS for shell staff, etc)'
    ]
  }
];





const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});


async function createTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL
    );
    CREATE TABLE IF NOT EXISTS category_types (
      id SERIAL PRIMARY KEY,
      category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
      type_name TEXT NOT NULL,
      UNIQUE(category_id, type_name)
    );
  `);
}

async function seedCategoriesAndTypes() {
  for (const cat of INTERACTION_CATEGORIES) {
    const catRes = await pool.query(
      'INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name=EXCLUDED.name RETURNING id',
      [cat.name.toLowerCase()]
    );
    const categoryId = catRes.rows[0].id;
    for (const type of cat.types) {
      await pool.query(
        'INSERT INTO category_types (category_id, type_name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [categoryId, type.toLowerCase()]
      );
    }
  }
  console.log('Categories and types seeded!');
}

(async () => {
  await createTables();
  await seedCategoriesAndTypes();
  await pool.end();
})();
