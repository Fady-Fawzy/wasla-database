// A search box for one list: the same look and behaviour on every admin page that has one.

/** `label` names the list ("Search clients"); the placeholder repeats it. */
export default function ListSearch({ label, value, onChange, name = "list-search" }) {
  return (
    <input
      type="search"
      autoCapitalize="none"
      autoCorrect="off"
      autoComplete="off"
      name={name}
      aria-label={label}
      placeholder={label + "…"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
