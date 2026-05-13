import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

function Login() {
  const [isOpen, setIsOpen] = useState(false);

  function toggleConfig() {
    setIsOpen((prev) => !prev);
  }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <h1 className="text-2xl md:text-3xl font-bold mb-6">
        Tela de Login
      </h1>
    </div>
  );
}

export default Login;
