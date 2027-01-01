"use client"

import * as React from "react"
import * as SheetPrimitive from "@radix-ui/react-dialog"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * High-Performance Lag-Free Swipeable Sheet Engine (Storify Launch 1.0.1):
 * - Single real interactive drag bar with dedicated touch + pointer capture (fixes Admin Panel menu drag-down)
 * - Strict ref-counted background scroll lock so the page behind never scrolls while open
 * - Zero forced layout reflow during drag, rAF-batched GPU translate3d transforms, no mobile blur jank
 */

const SheetCloseContext = React.createContext<(() => void) | null>(null)
const SheetOpenContext = React.createContext<boolean>(false)

let activeScrollLocks = 0
let savedHtmlOverflow = ""
let savedBodyOverflow = ""
let savedHtmlOverscroll = ""
let savedBodyOverscroll = ""

function acquireBodyScrollLock() {
  if (typeof document === "undefined") return
  if (activeScrollLocks === 0) {
    savedHtmlOverflow = document.documentElement.style.overflow
    savedBodyOverflow = document.body.style.overflow
    savedHtmlOverscroll = document.documentElement.style.overscrollBehavior
    savedBodyOverscroll = document.body.style.overscrollBehavior
    document.documentElement.style.overflow = "hidden"
    document.body.style.overflow = "hidden"
    document.documentElement.style.overscrollBehavior = "none"
    document.body.style.overscrollBehavior = "none"
  }
  activeScrollLocks += 1
}

function releaseBodyScrollLock() {
  if (typeof document === "undefined" || activeScrollLocks === 0) return
  activeScrollLocks = Math.max(0, activeScrollLocks - 1)
  if (activeScrollLocks === 0) {
    document.documentElement.style.overflow = savedHtmlOverflow
    document.body.style.overflow = savedBodyOverflow
    document.documentElement.style.overscrollBehavior = savedHtmlOverscroll
    document.body.style.overscrollBehavior = savedBodyOverscroll
  }
}

function Sheet({
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Root>) {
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

  const closeSheet = React.useCallback(() => {
    handleOpenChange(false)
  }, [handleOpenChange])

  React.useEffect(() => {
    if (!open) return
    acquireBodyScrollLock()
    return () => {
      releaseBodyScrollLock()
    }
  }, [open])

  return (
    <SheetOpenContext.Provider value={open}>
      <SheetCloseContext.Provider value={closeSheet}>
        <SheetPrimitive.Root
          data-slot="sheet"
          open={open}
          onOpenChange={handleOpenChange}
          {...props}
        />
      </SheetCloseContext.Provider>
    </SheetOpenContext.Provider>
  )
}

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({
  className,
  style,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      style={style}
      className={cn(
        "fixed inset-0 z-[80] touch-none bg-black/45 transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        "data-[state=open]:duration-200 data-[state=closed]:duration-150",
        className,
      )}
      {...props}
    />
  )
}

function findScrollableAncestor(
  target: EventTarget | null,
  root: HTMLElement | null,
): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null
  while (node && node !== root) {
    const style = window.getComputedStyle(node)
    if (
      (style.overflowY === "auto" || style.overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight + 1
    ) {
      return node
    }
    node = node.parentElement
  }
  return null
}

function SheetContent({
  className,
  children,
  side = "bottom",
  showCloseButton = false,
  swipeable = true,
  style,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: "top" | "right" | "bottom" | "left"
  showCloseButton?: boolean
  swipeable?: boolean
}) {
  // All side popups open smoothly from the bottom across User, Admin, Staff & Seller panels.
  const resolvedSide: "top" | "bottom" = side === "top" ? "top" : "bottom"
  const closeSheet = React.useContext(SheetCloseContext)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const overlayRef = React.useRef<HTMLDivElement | null>(null)
  const dismissTimerRef = React.useRef<number | null>(null)
  const rafRef = React.useRef<number | null>(null)

  const dragState = React.useRef<{
    active: boolean
    fromHandle: boolean
    locked: boolean
    dismissing: boolean
    pointerId: number | null
    startX: number
    startY: number
    startTime: number
    offset: number
    cachedSize: number
    scrollParent: HTMLElement | null
  }>({
    active: false,
    fromHandle: false,
    locked: false,
    dismissing: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    offset: 0,
    cachedSize: 420,
    scrollParent: null,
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

  // Prevent background page scroll/rubber-band while actively dragging the sheet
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

  const applyDragTransform = React.useCallback((offset: number, immediate: boolean) => {
    const el = contentRef.current
    if (!el) return

    el.style.transition = immediate
      ? "none"
      : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)"

    if (offset === 0) {
      el.style.transform = ""
      el.style.willChange = ""
    } else {
      el.style.willChange = "transform"
      el.style.transform = `translate3d(0, ${offset}px, 0)`
    }

    if (overlayRef.current) {
      const size = Math.max(180, dragState.current.cachedSize)
      const progress = Math.min(1, Math.max(0, Math.abs(offset) / size))
      overlayRef.current.style.transition = immediate ? "none" : "opacity 170ms ease-out"
      overlayRef.current.style.opacity = offset === 0 ? "" : String(Math.max(0, 1 - progress))
    }
  }, [])

  const dismissSmoothly = React.useCallback(() => {
    const el = contentRef.current
    if (!el || dragState.current.dismissing) {
      closeSheet?.()
      return
    }
    dragState.current.dismissing = true

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }

    const exitDistance = Math.max(
      dragState.current.cachedSize + 40,
      window.innerHeight * 0.65,
    )
    const dismissSign = resolvedSide === "bottom" ? 1 : -1
    const targetOffset = exitDistance * dismissSign

    el.style.willChange = "transform"
    el.style.transition = "transform 175ms cubic-bezier(0.32, 0.72, 0, 1)"
    el.style.transform = `translate3d(0, ${targetOffset}px, 0)`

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
      closeSheet?.()
    }, 165)
  }, [closeSheet, resolvedSide])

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

    const dismissSign = resolvedSide === "bottom" ? 1 : -1
    const dismissDistance = st.offset * dismissSign
    const elapsed = Math.max(16, performance.now() - st.startTime)
    const velocity = (dismissDistance / elapsed) * 1000 // px/s

    if (dismissDistance > 76 || (dismissDistance > 26 && velocity > 360)) {
      dismissSmoothly()
    } else if (st.offset !== 0) {
      st.offset = 0
      applyDragTransform(0, false)
    }
  }, [applyDragTransform, dismissSmoothly, resolvedSide])

  const updateDragPosition = React.useCallback(
    (clientX: number, clientY: number) => {
      const st = dragState.current
      if (!st.active || st.dismissing) return
      const dx = clientX - st.startX
      const dy = clientY - st.startY
      const dismissSign = resolvedSide === "bottom" ? 1 : -1
      const aligned = dy * dismissSign

      if (!st.locked) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return
        if (!st.fromHandle) {
          if (Math.abs(dx) > Math.abs(dy) * 1.1 || aligned <= 0) {
            st.active = false
            return
          }
          if (st.scrollParent && resolvedSide === "bottom" && st.scrollParent.scrollTop > 2) {
            st.active = false
            return
          }
        } else if (aligned <= 0) {
          return
        }
        st.locked = true
      }

      if (aligned <= 0) {
        if (st.offset !== 0) {
          st.offset = 0
          applyDragTransform(0, true)
        }
        return
      }

      const offset = aligned * dismissSign
      st.offset = offset

      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null
          if (dragState.current.active && !dragState.current.dismissing) {
            applyDragTransform(dragState.current.offset, true)
          }
        })
      }
    },
    [applyDragTransform, resolvedSide],
  )

  // Dedicated pointer drag on the real handle bar (works on touch, mouse, and trackpad — even over scrollable admin menus)
  const handleBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeable || dragState.current.dismissing) return
    if (e.pointerType === "mouse" && e.button !== 0) return
    e.stopPropagation()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Ignore synthetic capture failures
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
      offset: 0,
      cachedSize: contentRef.current?.offsetHeight || window.innerHeight * 0.65,
      scrollParent: null,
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
    if (!swipeable || dragState.current.dismissing || dragState.current.fromHandle || e.touches.length !== 1) {
      return
    }
    const el = contentRef.current
    const scrollParent = findScrollableAncestor(e.target, el)

    if (scrollParent) {
      if (resolvedSide === "bottom" && scrollParent.scrollTop > 2) return
      if (
        resolvedSide === "top" &&
        scrollParent.scrollTop + scrollParent.clientHeight < scrollParent.scrollHeight - 2
      ) {
        return
      }
    }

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
      offset: 0,
      cachedSize: el?.offsetHeight || window.innerHeight * 0.65,
      scrollParent,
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

  const realDragBar = (
    <div
      data-sheet-drag-handle="true"
      aria-hidden="true"
      onPointerDown={handleBarPointerDown}
      onPointerMove={handleBarPointerMove}
      onPointerUp={handleBarPointerUp}
      onPointerCancel={handleBarPointerUp}
      className="flex w-full shrink-0 cursor-grab select-none items-center justify-center py-2.5 touch-none active:cursor-grabbing"
    >
      <span className="h-1.5 w-11 rounded-full bg-foreground/25 transition-colors hover:bg-foreground/40" />
    </div>
  )

  return (
    <SheetPortal>
      <SheetOverlay ref={overlayRef} />
      <SheetPrimitive.Content
        ref={contentRef}
        data-slot="sheet-content"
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
          "fixed z-[90] flex flex-col gap-0 overscroll-contain border-border/60 bg-background/[0.98] shadow-2xl outline-none dark:border-white/12 dark:bg-background/[0.97]",
          "data-[state=open]:animate-in data-[state=closed]:animate-out",
          "ease-[cubic-bezier(0.22,1,0.36,1)] data-[state=open]:duration-200 data-[state=closed]:duration-150",
          resolvedSide === "top" &&
            "data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top inset-x-0 top-0 max-h-[88dvh] rounded-b-[26px] border-b",
          resolvedSide === "bottom" &&
            "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom inset-x-0 bottom-0 mx-auto max-h-[88dvh] w-full max-w-2xl rounded-t-[26px] border-t pb-[env(safe-area-inset-bottom)]",
          className,
          // Neutralize legacy side-drawer width/height classes when converted to bottom popup
          resolvedSide === "bottom" &&
            "!inset-x-0 !bottom-0 !top-auto !h-auto !max-h-[88dvh] !w-full !max-w-2xl !rounded-t-[26px] !rounded-b-none",
        )}
        {...props}
      >
        {resolvedSide === "bottom" && swipeable ? realDragBar : null}
        {children}
        {resolvedSide === "top" && swipeable ? realDragBar : null}
        {showCloseButton && (
          <SheetPrimitive.Close className="ring-offset-background focus:ring-ring data-[state=open]:bg-secondary absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-full opacity-75 transition-opacity hover:bg-muted hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none">
            <XIcon className="size-4" />
            <span className="sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1.5 p-4", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-foreground font-semibold", className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
