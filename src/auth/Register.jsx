import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { formSchema } from "../utils/FormSchema";
import { zodResolver } from "@hookform/resolvers/zod";
import { toastSuccess, toastError } from "../utils/notifyCustom";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { motion as Motion } from "framer-motion";
import { postApi } from "../api/api";
import { useDispatch } from "react-redux";
import { saveSession } from "../utils/session";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { tenantSlug } from "../utils/tenant";
import { referralCode } from "../utils/referral";
import { Sparkles } from "lucide-react";

export default function Register({ embedded = false }) {
  const [ref] = useState(referralCode); // read once on arrival, while ?ref= is still in the URL
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
    },
  });

  // Send the OTP, then hand the form over to the dedicated /verify-otp screen.
  const submitForm = async (formData) => {
    const url = `${import.meta.env.VITE_URL}${import.meta.env.VITE_REGISTER_SEND_OTP}`;
    setLoading(true);
    try {
      const res = await postApi(url, formData);
      if (res?.status === 200 || res?.status === true) {
        toastSuccess(res?.message || "OTP sent to your email");
        navigate("/verify-otp", { state: { form: { ...formData, tenant: tenantSlug(), ref }, otp: res?.otp } });
      }
    } catch (error) {
      toastError(error?.message || "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  // Google hands us an ID token; the backend verifies it and logs the investor in or creates one.
  const handleGoogle = async (credential) => {
    if (!credential) return;
    const res = await postApi(`${import.meta.env.VITE_URL}/auth/google`, { credential, tenant: tenantSlug(), ref });
    if (res?.status === true) {
      saveSession(res, dispatch);
      toastSuccess(res?.message || "Signed in with Google");
      navigate("/");
    }
  };

  return (
    <div className={`flex items-center justify-center bg-gray-50 dark:bg-[#020617] ${embedded ? "" : "min-h-screen px-4"}`}>
      <div className={`w-full max-w-md bg-white dark:bg-[#020617] ${embedded ? "py-4" : "rounded-2xl shadow-sm dark:shadow-none p-8 border border-gray-100 dark:border-white/10"}`}>
        <Motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Header */}
          <div className="text-center mb-6">
            <h1 className="text-2xl font-semibold text-blue-950 dark:text-gray-100">
              Create your account <Sparkles className="inline-block align-[-0.1em] ml-2 text-blue-600 dark:text-blue-400" size="0.9em" aria-hidden="true" />
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
              Start investing smarter with Wealthcrop
            </p>
          </div>

          {/* Register Form */}
          <form
            className="space-y-5"
            noValidate
            onSubmit={handleSubmit(submitForm)}
          >
            {/* Username */}
            <div>
              <label className="block text-sm font-medium text-blue-950 dark:text-gray-200 mb-1">
                Username
              </label>
              <input
                {...register("username")}
                type="text"
                placeholder="Enter your username"
                className="w-full border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 rounded-lg px-4 py-2 text-sm
                focus:outline-none focus:ring-1 focus:ring-blue-700 text-blue-950 dark:text-gray-100 placeholder:text-gray-400"
              />
              {errors.username && (
                <p className="text-red-600 text-sm mt-1">
                  {errors.username.message}
                </p>
              )}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-blue-950 dark:text-gray-200 mb-1">
                Email
              </label>
              <input
                type="email"
                {...register("email")}
                placeholder="Enter your email"
                className="w-full border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 rounded-lg px-4 py-2 text-sm
                focus:outline-none focus:ring-1 focus:ring-blue-700 text-blue-950 dark:text-gray-100 placeholder:text-gray-400"
              />
              {errors.email && (
                <p className="text-red-600 text-sm mt-1">
                  {errors.email.message}
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-blue-950 dark:text-gray-200 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  {...register("password")}
                  placeholder="Create a password"
                  className="w-full border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 rounded-lg px-4 py-2 pr-10 text-sm
                  focus:outline-none focus:ring-1 focus:ring-blue-700 text-blue-950 dark:text-gray-100 placeholder:text-gray-400"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-3 flex items-center text-gray-500 dark:text-gray-400 hover:text-blue-700 dark:hover:text-blue-400"
                >
                  {showPassword ? <FaEye /> : <FaEyeSlash />}
                </button>
              </div>
              {errors.password && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full bg-blue-950 dark:bg-blue-600 cursor-pointer text-white rounded-lg py-2 font-medium hover:bg-blue-900 dark:hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed transition"
              disabled={loading}
            >
              {loading ? "Please wait..." : "Continue"}
            </button>

            {/* Google Sign Up */}
            <GoogleSignInButton onCredential={handleGoogle} />
          </form>

          {/* Footer */}
          <div className="text-center text-sm text-gray-600 dark:text-gray-400 mt-5">
            Already have an account?{" "}
            <Link
              to="/login"
              className="text-blue-800 dark:text-blue-400 hover:text-blue-950 dark:hover:text-blue-300 font-medium"
            >
              Login
            </Link>
          </div>
        </Motion.div>
      </div>
    </div>
  );
}
