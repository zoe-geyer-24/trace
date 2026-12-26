"use client";
export default function ErrorPage({ reset }) {
  return (
    <div className="wrap">
      <div className="empty" style={{ paddingTop: 120 }}><div className="big">Something went wrong.</div>Try again. If it keeps happening, close Trace and reopen it.<br /><br />
        <button className="btn btn-sage" onClick={reset}>Try again</button></div>
    </div>
  );
}
