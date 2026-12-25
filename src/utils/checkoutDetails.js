// What the checkout needs before an order can be delivered, and the words for
// what isn't there yet. The API checks the same (deliveryDetails.js in the
// backend's src/utils) and has the last word, which can name fields too.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A Ghana number has 9 digits after the 0 or +233.
const tooShort = (phone) => phone.replace(/\D/g, '').length < 9;

/** What's missing from the form, as { field: words }, in the order of the page. */
export function missingDetails(form) {
  const has = (field) => form[field].trim() !== '';
  const missing = {};
  if (!has('email')) missing.email = 'Enter your email address.';
  else if (!EMAIL.test(form.email.trim())) missing.email = "That email address doesn't look right.";
  // One name is enough: some people have one, and so do some saved addresses.
  if (!has('firstName') && !has('lastName')) missing.firstName = 'Enter your name.';
  if (!has('address')) missing.address = 'Enter your address. A landmark nearby helps too.';
  if (!has('city')) missing.city = 'Enter your town or city.';
  if (!has('state')) missing.state = 'Choose your region.';
  if (!has('phone')) missing.phone = 'Enter a phone number, so we can reach you about the delivery.';
  else if (tooShort(form.phone)) missing.phone = 'That phone number looks too short.';
  return missing;
}

// What the API calls each field, and what it's called here.
const FIELDS = { email: 'email', name: 'firstName', line1: 'address', city: 'city', state: 'state', phone: 'phone' };

/** The same, from the API's answer to an order. Empty if it wasn't about these. */
export function refusedDetails(err) {
  const details = err?.response?.data?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.filter(({ path }) => FIELDS[path]).map(({ path, msg }) => [FIELDS[path], msg]));
}
