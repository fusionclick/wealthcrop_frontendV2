import React from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { LoginTeaser } from './hovercomp/LoginTeaser'

const ProtectRoute = ({children, user, redirect="/login"}) => {
  // QA I71 — a guest sees the blurred teaser with "Login to Access", not a silent bounce.
  if (!user) return redirect === "/login" ? <LoginTeaser /> : <Navigate to={redirect} />
  return children? children : <Outlet/>
}

export default ProtectRoute