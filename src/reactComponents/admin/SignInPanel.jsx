// Shown on /admin when nobody is signed in.
// Props: onSignIn (starts Google sign-in), notice (optional message, e.g. after a non-admin was
// signed out).
function SignInPanel({ onSignIn, notice }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <h1 className="text-xl font-bold">Admin</h1>
      {notice && (
        <p role="alert" className="text-red-700">{notice}</p>
      )}
      <button
        type="button"
        onClick={onSignIn}
        className="rounded border border-gray-300 bg-white px-4 py-2 text-black hover:bg-gray-100"
      >
        Sign in with Google
      </button>
    </div>
  );
}

export default SignInPanel;
