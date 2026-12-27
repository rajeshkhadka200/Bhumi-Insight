import { Link } from "react-router-dom";
import { buttonClasses } from "./buttonClasses";

export default function Button({ variant, size, className, href, type = "button", ...props }) {
  const classes = buttonClasses({ variant, size, className });
  if (href) return <Link to={href} className={classes} {...props} />;
  return <button type={type} className={classes} {...props} />;
}
