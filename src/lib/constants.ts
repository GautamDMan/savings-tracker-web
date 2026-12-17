export const DESTINATIONS = ['Bank / Post office', 'Fixed deposit', 'Mutual fund', 'Stocks', 'Gold', 'PPF / EPF / NPS', 'Other'];

export const DEPOSIT_PRODUCTS = [
  'Savings account', 'Fixed deposit', 'Recurring deposit', 'Time deposit', 'Monthly Income Scheme (MIS)',
  'NSC', 'Kisan Vikas Patra', 'Senior Citizens Savings Scheme', 'Sukanya Samriddhi', 'Other'
];
/** Products where value grows by compounding from principal, so we can estimate value from rate + dates. */
export const COMPOUNDING_PRODUCTS = new Set(['Fixed deposit', 'Time deposit', 'NSC', 'Kisan Vikas Patra']);

export const INSTITUTIONS = [
  'India Post (Post Office)', 'State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank',
  'Punjab National Bank', 'Bank of Baroda', 'Canara Bank', 'Union Bank of India', 'IDFC FIRST Bank', 'Bajaj Finance'
];

export const OTHER_KINDS = ['PPF', 'EPF', 'NPS', 'Gold', 'Silver', 'Sovereign Gold Bond', 'Real estate', 'Crypto', 'Cash', 'Insurance (surrender value)', 'Other'];
export const LIABILITY_KINDS = ['Home loan', 'Car loan', 'Personal loan', 'Education loan', 'Credit card', 'Other'];
export const COMPOUNDING = ['1', '2', '4', '12'];
