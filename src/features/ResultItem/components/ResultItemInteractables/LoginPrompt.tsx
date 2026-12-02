import { FC } from "react";
import { useLocation } from "react-router-dom";
import { getFormattedLoginURL } from "@/features/UserAuth/utils/userApi";

interface LoginPromptProps {
  /** What logging in unlocks, completing the sentence "Log in to ...". */
  action: string;
}

/** Tooltip copy for a control that needs a signed-in user, with "Log in" linked to the login route. */
const LoginPrompt: FC<LoginPromptProps> = ({ action }) => {
  const location = useLocation();

  return <><a href={getFormattedLoginURL(location)}>Log in</a> to {action}.</>;
};

export default LoginPrompt;
