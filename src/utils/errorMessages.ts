/**
 * Checks whether an error appears to be caused by lost connectivity or a
 * transient network interruption without relying on internal backend strings.
 */
export function isNetworkError(error?: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (!error) return false;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  return /failed to fetch|network\s*error|networkerror|load failed|offline|err_internet_disconnected|timeout/i.test(
    message
  );
}

export function getCourseLoadErrorCopy(options: {
  isOnline: boolean;
  error?: unknown;
}): { title: string; description: string } {
  if (!options.isOnline || isNetworkError(options.error)) {
    return {
      title: "You're currently offline.",
      description: "Please check your internet connection and try again.",
    };
  }
  return {
    title: "Unable to load courses.",
    description: "We couldn't retrieve the course catalogue right now.",
  };
}

export function getReviewSubmitErrorCopy(options: {
  isOnline: boolean;
  error?: unknown;
}): { title: string; description: string } {
  if (!options.isOnline || isNetworkError(options.error)) {
    return {
      title: "You're currently offline.",
      description:
        "Please check your internet connection and try again. Your review details have been preserved.",
    };
  }
  return {
    title: "Your review couldn't be submitted.",
    description:
      "Something interrupted the submission. Please try again. Your review details have been preserved.",
  };
}
