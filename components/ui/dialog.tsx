"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Lag-Free Adaptive Dialog Engine (Storify Launch 1.0.1):
 * - Mobile (< 640px): Smooth swipe-to-dismiss Bottom Sheet with a single real interactive drag bar
 *   and zero heavy mobile backdrop-blur jank.
 * - Desktop (>= 640px): Crisp centered modal.
 * - Strict ref-counted body scroll lock so the background page never scrolls while open.
 */

const DialogCloseContext = React.createContext<(() => void) | null>(null)

let activeDialogScrollLocks = 0
let savedDialogHtmlOverflow = ""
let savedDialogBodyOverflow = ""
let savedDialogHtmlOverscroll = ""
let savedDialogBodyOverscroll = ""

function acquireDialogScrollLock() {
  if (typeof document === "undefined") return
  if (activeDialogScrollLocks === 0) {
    savedDialogHtmlOverflow = document.documentElement.style.overflow
    savedDialogBodyOverflow = document.body.style.overflow
    savedDialogHtmlOverscroll = document.documentElement.style.overscrollBehavior
    savedDialogBodyOverscroll = document.body.style.overscrollBehavior
    document.documentElement.style.overflow = "hidden"
    document.body.style.overflow = "hidden"
    document.documentElement.style.overscrollBehavior = "none"
    document.body.style.overscrollBehavior = "none"
  }
  activeDialogScrollLocks += 1
}

function releaseDialogScrollLock() {
  if (typeof document === "undefined" || activeDialogScrollLocks === 0) return
  activeDialogScrollLocks = Math.max(0, activeDialogScrollLocks - 1)
  if (activeDialogScrollLocks === 0) {
    document.documentElement.style.overflow = savedDialogHtmlOverflow
    document.body.style.overflow = savedDialogBodyOverflow
    document.documentElement.style.overscrollBehavior = savedDialogHtmlOverscroll
    document.body.style.overscrollBehavior = savedDialogBodyOverscroll
  }
}

function Dialog({
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(Boolean(defaultOpen))
  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : uncontrolledOpen

  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolledOpen(next)
      onOpenChange?.(next)
    },
    [isControlled, onOpenChange],
  )

  const closeDialog = React.useCallback(() => {
    handleOpenChange(false)
  }, [handleOpenChange])

  React.useEffect(() => {
    if (!open) return
    acquireDialogScrollLock()
    return () => {
      releaseDialogScrollLock()
    }
  }, [open])

  return (
    <DialogCloseContext.Provider value={closeDialog}>
      <DialogPrimitive.Root
        data-slot="dialog"
        open={open}
        onOpenChange={handleOpenChange}
        {...props}
      />
    </DialogCloseContext.Provider>
  )
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  style,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      style={style}
      className={cn(
        "fixed inset-0 z-50 touch-none bg-black/45 transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        "data-[state=open]:duration-200 data-[state=closed]:duration-150",
        className,
      )}
      {...props}
    />
  )
}

function canInnerScrollUp(target: EventTarget | null, root: HTMLElement | null): boolean {
  let node = target instanceof HTMLElement ? target : null
  while (node && node !== root) {
    const style = window.getComputedStyle(node)
    if (
      (style.overflowY === "auto" || style.overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight &&
      node.scrollTop > 2
    ) {
      return true
    }
    node = node.parentElement
  }
  return false
}

function DialogContent({
  className,
  children,
  showCloseButton = false,
  style,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
}) {
  const closeDialog = React.useContext(DialogCloseContext)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const overlayRef = React.useRef<HTMLDivElement | null>(null)
  const dismissTimerRef = React.useRef<number | null>(null)
  const rafRef = React.useRef<number | null>(null)

  const dragState = React.useRef({
    active: false,
    fromHandle: false,
    locked: false,
    dismissing: false,
    pointerId: null as number | null,
    startX: 0,
    startY: 0,
    startTime: 0,
    offsetY: 0,
    cachedHeight: 420,
  })

  React.useEffect(() => {
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current)
        dismissTimerRef.current = null
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [])

  React.useEffect(() => {
    const el = contentRef.current
    if (!el) return
    const onNativeTouchMove = (e: TouchEvent) => {
      if (dragState.current.active && (dragState.current.fromHandle || dragState.current.locked)) {
        if (e.cancelable) e.preventDefault()
      }
    }
    el.addEventListener("touchmove", onNativeTouchMove, { passive: false })
    return () => {
      el.removeEventListener("touchmove", onNativeTouchMove)
    }
  }, [])

  const applyDrag = React.useCallback((offsetY: number, immediate: boolean) => {
    const el = contentRef.current
    if (!el) return
    el.style.transition = immediate
      ? "none"
      : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)"
    if (offsetY === 0) {
      el.style.transform = ""
      el.style.willChange = ""
    } else {
      el.style.willChange = "transform"
      el.style.transform = `translate3d(0, ${offsetY}px, 0)`
    }

    if (overlayRef.current) {
      const h = Math.max(160, dragState.current.cachedHeight)
      const progress = Math.min(1, Math.max(0, offsetY / h))
      overlayRef.current.style.transition = immediate ? "none" : "opacity 170ms ease-out"
      overlayRef.current.style.opacity = offsetY === 0 ? "" : String(Math.max(0, 1 - progress))
    }
  }, [])

  const dismissSmoothly = React.useCallback(() => {
    const el = contentRef.current
    if (!el || dragState.current.dismissing) {
      closeDialog?.()
      return
    }
    dragState.current.dismissing = true

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }

    const exitDistance = Math.max(dragState.current.cachedHeight + 40, window.innerHeight * 0.6)
    el.style.willChange = "transform"
    el.style.transition = "transform 175ms cubic-bezier(0.32, 0.72, 0, 1)"
    el.style.transform = `translate3d(0, ${exitDistance}px, 0)`

    if (overlayRef.current) {
      overlayRef.current.style.transition = "opacity 150ms ease-out"
      overlayRef.current.style.opacity = "0"
    }

    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current)
    }
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null
      dragState.current.dismissing = false
      closeDialog?.()
    }, 165)
  }, [closeDialog])

  const finishDrag = React.useCallback(() => {
    const st = dragState.current
    if (!st.active || st.dismissing) return
    st.active = false
    st.fromHandle = false
    st.pointerId = null

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }

    const elapsed = Math.max(16, performance.now() - st.startTime)
    const velocity = (st.offsetY / elapsed) * 1000

    if (st.offsetY > 78 || (st.offsetY > 28 && velocity > 380)) {
      dismissSmoothly()
    } else if (st.offsetY !== 0) {
      st.offsetY = 0
      applyDrag(0, false)
    }
  }, [applyDrag, dismissSmoothly])

  const updateDragPosition = React.useCallback(
    (clientX: number, clientY: number) => {
      const st = dragState.current
      if (!st.active || st.dismissing) return
      const dx = clientX - st.startX
      const dy = clientY - st.startY

      if (!st.locked) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        if (!st.fromHandle && (Math.abs(dx) > Math.abs(dy) * 1.15 || dy <= 0)) {
          st.active = false
          return
        }
        st.locked = true
      }

      const offsetY = Math.max(0, dy)
      st.offsetY = offsetY

      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null
          if (dragState.current.active && !dragState.current.dismissing) {
            applyDrag(dragState.current.offsetY, true)
          }
        })
      }
    },
    [applyDrag],
  )

  const handleBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState.current.dismissing) return
    if (e.pointerType === "mouse" && e.button !== 0) return
    e.stopPropagation()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Ignore
    }
    dragState.current = {
      active: true,
      fromHandle: true,
      locked: true,
      dismissing: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      offsetY: 0,
      cachedHeight: contentRef.current?.offsetHeight || window.innerHeight * 0.65,
    }
  }

  const handleBarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragState.current
    if (!st.active || !st.fromHandle || st.pointerId !== e.pointerId) return
    e.stopPropagation()
    updateDragPosition(e.clientX, e.clientY)
  }

  const handleBarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragState.current
    if (!st.fromHandle || st.pointerId !== e.pointerId) return
    e.stopPropagation()
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // Ignore
    }
    finishDrag()
  }

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (typeof window === "undefined" || window.innerWidth >= 640) return
    if (dragState.current.dismissing || dragState.current.fromHandle || e.touches.length !== 1) return
    if (canInnerScrollUp(e.target, contentRef.current)) return
    const touch = e.touches[0]
    dragState.current = {
      active: true,
      fromHandle: false,
      locked: false,
      dismissing: false,
      pointerId: null,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: performance.now(),
      offsetY: 0,
      cachedHeight: contentRef.current?.offsetHeight || window.innerHeight * 0.65,
    }
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dragState.current.fromHandle || e.touches.length !== 1) return
    const touch = e.touches[0]
    updateDragPosition(touch.clientX, touch.clientY)
  }

  const handleTouchEnd = () => {
    if (dragState.current.fromHandle) return
    finishDrag()
  }

  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay ref={overlayRef} />
      <DialogPrimitive.Content
        ref={contentRef}
        data-slot="dialog-content"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
          ...style,
        }}
        className={cn(
          "fixed z-50 grid w-full gap-4 overscroll-contain border border-border/60 bg-background/[0.98] shadow-2xl outline-none dark:border-white/12 dark:bg-background/[0.97]",
          "data-[state=open]:animate-in data-[state=closed]:animate-out",
          "ease-[cubic-bezier(0.22,1,0.36,1)] data-[state=closed]:duration-160 data-[state=open]:duration-220",
          // Mobile (< 640px): Lag-free swipeable Bottom Sheet
          "max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:left-0 max-sm:max-h-[90dvh] max-sm:translate-x-0 max-sm:translate-y-0 max-sm:overflow-y-auto max-sm:rounded-t-[26px] max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:px-5 max-sm:pt-1 max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]",
          "max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:slide-in-from-bottom",
          // Desktop (>= 640px): Crisp centered modal
          "sm:top-[50%] sm:left-[50%] sm:max-w-lg sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-2xl sm:p-6",
          "sm:data-[state=closed]:fade-out-0 sm:data-[state=open]:fade-in-0 sm:data-[state=closed]:zoom-out-95 sm:data-[state=open]:zoom-in-95",
          className,
        )}
        {...props}
      >
        {/* Single real interactive grab handle on mobile bottom sheet */}
        <div
          data-dialog-drag-handle="true"
          aria-hidden="true"
          onPointerDown={handleBarPointerDown}
          onPointerMove={handleBarPointerMove}
          onPointerUp={handleBarPointerUp}
          onPointerCancel={handleBarPointerUp}
          className="-mx-5 flex cursor-grab select-none items-center justify-center py-2 touch-none active:cursor-grabbing sm:hidden"
        >
          <span className="h-1.5 w-11 rounded-full bg-foreground/25" />
        </div>
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="ring-offset-background focus:ring-ring data-[state=open]:bg-accent data-[state=open]:text-muted-foreground absolute top-3.5 right-3.5 inline-flex h-8 w-8 items-center justify-center rounded-full opacity-75 transition-opacity hover:bg-muted hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-none font-semibold", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
