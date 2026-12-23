/** Says why nothing moves. It shows in browsers without WebGL and nowhere else. */
export const NoGlass = ({ className = "" }: { className?: string }) => (
  <p className={`${className} hidden text-small text-soft in-data-flat:block`}>Your browser cannot show 3D here. The guides and the code still work.</p>
);
