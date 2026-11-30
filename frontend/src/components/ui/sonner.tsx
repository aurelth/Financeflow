"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme()

  return (
    <Sonner
      theme={(resolvedTheme === "dark" ? "dark" : "light") as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" style={{ color: "var(--ff-income)" }} />
        ),
        info: (
          <InfoIcon className="size-4" style={{ color: "var(--ff-scheduled)" }} />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" style={{ color: "var(--ff-pending)" }} />
        ),
        error: (
          <OctagonXIcon className="size-4" style={{ color: "var(--ff-expense)" }} />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--ff-bg-card)",
          "--normal-text": "var(--ff-text-primary)",
          "--normal-border": "var(--ff-border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
