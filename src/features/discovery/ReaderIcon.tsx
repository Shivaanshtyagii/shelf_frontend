const paths = {
  expand: "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5",
  print: "M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7zM17 11h1",
  save: "M5 3h14v18l-7-5-7 5z",
};
export function ReaderIcon({
  name,
  filled = false,
}: {
  name: keyof typeof paths;
  filled?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill={filled ? "currentColor" : "none"}
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
