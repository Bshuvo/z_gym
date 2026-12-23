import { Link } from 'react-router-dom';

function Message({ code, title, text }: { code: string; title: string; text: string }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-5xl font-semibold text-brand-600">{code}</p>
      <h1 className="mt-4 text-xl font-semibold text-iron-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <Link to="/" className="mt-6 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
        Back to my home page
      </Link>
    </div>
  );
}

export function UnauthorizedPage() {
  return <Message code="403" title="You do not have access to this page" text="Your role is not allowed to open this page. Ask a gym administrator if you think this is a mistake." />;
}

export function NotFoundPage() {
  return <Message code="404" title="Page not found" text="The page you are looking for does not exist or has been moved." />;
}
