import Link from "next/link";
import Header from "../components/Header";

export default function NotFound() {
  return (
    <div className="wrap"><Header />
      <div className="empty"><div className="big">This page doesn't exist.</div>The link may be old or mistyped.<br /><br />
        <Link className="btn btn-sage" href="/">Find a restaurant</Link></div>
    </div>
  );
}
