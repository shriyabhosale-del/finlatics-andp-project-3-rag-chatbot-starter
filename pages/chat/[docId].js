import React, { useEffect } from "react";
import { useRouter } from "next/router";

const ChatDocPage = () => {
  const router = useRouter();

  useEffect(() => {
    router.replace("/");
  }, [router]);

  return null;
};

export default ChatDocPage;
