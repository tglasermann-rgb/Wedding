/** Re-mounts on every tab change, giving each page a soft entrance. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-[page-in_.35s_cubic-bezier(.2,.8,.2,1)_both]">{children}</div>;
}
