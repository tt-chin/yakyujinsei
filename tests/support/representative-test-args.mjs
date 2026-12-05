export function useRepresentativeCases({flags = [], values = []} = {}) {
  const args = process.argv.slice(2);
  const switches = new Set(['--quick-representative', ...flags]);
  const options = new Set(['--playwright', '--browser', ...values]);
  const seen = new Set();
  for (const arg of args) {
    const separator = arg.indexOf('=');
    const name = separator === -1 ? arg : arg.slice(0, separator);
    const valid = separator === -1 ? switches.has(name) : options.has(name) && separator < arg.length - 1;
    if (!valid || seen.has(name)) throw new Error('Invalid or duplicate test argument: ' + name);
    seen.add(name);
  }
  const representative = seen.has('--quick-representative');
  if (representative && [...flags, '--preview', '--diagnostic-seed'].some(option => seen.has(option))) {
    throw new Error('--quick-representative cannot be combined with a manual test mode');
  }
  return representative;
}
