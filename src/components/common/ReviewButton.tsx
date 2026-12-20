import { useNavigate } from "react-router";

type ReviewButtonProps = {
  variant?: "navbar" | "floating";
};

export default function ReviewButton({
  variant = "navbar",
}: ReviewButtonProps) {
  const navigate = useNavigate();

  const handleClick = () => {
    navigate("/write-review");
  };

  if (variant === "floating") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label="Share your experience"
        className="fixed bottom-8 right-8 h-16 w-16 bg-indigo-600 text-white rounded-[24px] shadow-2xl shadow-indigo-200 flex items-center justify-center hover:scale-110 active:scale-95 transition-all group z-40"
      >
        <i className="fa-solid fa-pen-nib text-2xl"></i>

        <span className="absolute right-full mr-4 bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
          Share Your Experience
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="hidden sm:flex bg-slate-900 text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-xl shadow-slate-200 hover:bg-slate-800 hover:-translate-y-0.5 active:translate-y-0 transition-all items-center space-x-2"
    >
      <span>Post Review</span>
      <i className="fa-solid fa-plus text-[10px] opacity-60"></i>
    </button>
  );
}
