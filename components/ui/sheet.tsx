"use client"

import * as React from "react"
import * as SheetPrimitive from "@radix-ui/react-dialog"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * High-Performance Swipeable Sheet Engine (Storify v3.4.3):
 * - Zero forced layout reflow during touchmove (height cached on touchstart)
 * - rAF-batched GPU translate3d transforms with no backdrop-blur drag jank
 * - Never pulls bottom popups upward when scrolling inner content (e.g. CartDrawer)
 */

const SheetCloseContext = React.createContext<(() => void) | null>(null)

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

  return (
    <SheetCloseContext.Provider value={closeSheet}>
      <SheetPrimitive.Root
        data-slot="sheet"
        open={open}
        onOpenChange={handleOpenChange}
        {...props}
      />
    </SheetCloseContext.Provider>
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
        "fixed inset-0 z-[80] bg-black/42 transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        "data-[state=open]:duration-220 data-[state=closed]:duration-160",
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
    locked: boolean
    dismissing: boolean
    startX: number
    startY: number
    startTime: number
    offset: number
    cachedSize: number
    scrollParent: HTMLElement | null
  }>({
    active: false,
    locked: false,
    dismissing: false,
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

  const applyDragTransform = React.useCallback((offset: number, immediate: boolean) => {
    const el = contentRef.current
    if (!el) return

    el.style.transition = immediate
      ? "none"
      : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"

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
      overlayRef.current.style.transition = immediate ? "none" : "opacity 180ms ease-out"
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
    el.style.transition = "transform 185ms cubic-bezier(0.32, 0.72, 0, 1)"
    el.style.transform = `translate3d(0, ${targetOffset}px, 0)`

    if (overlayRef.current) {
      overlayRef.current.style.transition = "opacity 160ms ease-out"
      overlayRef.current.style.opacity = "0"
    }

    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current)
    }
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null
      dragState.current.dismissing = false
      closeSheet?.()
    }, 175)
  }, [closeSheet, resolvedSide])

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!swipeable || dragState.current.dismissing || e.touches.length !== 1) return
    const el = contentRef.current
    const scrollParent = findScrollableAncestor(e.target, el)

    // If inside a scrollable list and not at the edge, let native scroll handle it completely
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
      locked: false,
      dismissing: false,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: performance.now(),
      offset: 0,
      cachedSize: el?.offsetHeight || window.innerHeight * 0.65,
      scrollParent,
    }
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const st = dragState.current
    if (!st.active || st.dismissing || e.touches.length !== 1) return
    const touch = e.touches[0]
    const dx = touch.clientX - st.startX
    const dy = touch.clientY - st.startY
    const dismissSign = resolvedSide === "bottom" ? 1 : -1
    const aligned = dy * dismissSign

    if (!st.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      // Horizontal gesture or scrolling OPPOSITE to dismiss direction (e.g., scrolling cart items UP):
      // immediately yield to native scrolling so the popup NEVER jumps upward!
      if (Math.abs(dx) > Math.abs(dy) * 1.1 || aligned <= 0) {
        st.active = false
        return
      }
      // Re-check scrollTop in case inner list scrolled
      if (st.scrollParent && resolvedSide === "bottom" && st.scrollParent.scrollTop > 2) {
        st.active = false
        return
      }
      st.locked = true
    }

    // Never allow dragging past 0 in the opposite direction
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
  }

  const handleTouchEnd = () => {
    const st = dragState.current
    if (!st.active || st.dismissing) return
    st.active = false

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }

    const dismissSign = resolvedSide === "bottom" ? 1 : -1
    const dismissDistance = st.offset * dismissSign
    const elapsed = Math.max(16, performance.now() - st.startTime)
    const velocity = (dismissDistance / elapsed) * 1000 // px/s

    if (dismissDistance > 82 || (dismissDistance > 30 && velocity > 400)) {
      dismissSmoothly()
    } else if (st.offset !== 0) {
      st.offset = 0
      applyDragTransform(0, false)
    }
  }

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
          "fixed z-[90] flex flex-col gap-4 overscroll-contain border-border/60 bg-background/[0.97] shadow-2xl outline-none dark:border-white/12 dark:bg-background/[0.96]",
          "data-[state=open]:animate-in data-[state=closed]:animate-out",
          "ease-[cubic-bezier(0.22,1,0.36,1)] data-[state=open]:duration-220 data-[state=closed]:duration-160",
          resolvedSide === "top" &&
            "data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top inset-x-0 top-0 max-h-[88dvh] rounded-b-[26px] border-b",
          resolvedSide === "bottom" &&
            "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom inset-x-0 bottom-0 mx-auto max-h-[88dvh] w-full max-w-2xl rounded-t-[26px] border-t pb-[env(safe-area-inset-bottom)]",
          className,
          // Neutralize legacy side-drawer width/height classes when converted to bottom popup
          resolvedSide === "bottom" && "!inset-x-0 !bottom-0 !top-auto !h-auto !max-h-[88dvh] !w-full !max-w-2xl !rounded-t-[26px] !rounded-b-none",
        )}
        {...props}
      >
        {resolvedSide === "bottom" && swipeable && (
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 -mb-1 h-1.5 w-11 shrink-0 rounded-full bg-foreground/20"
          />
        )}
        {children}
        {resolvedSide === "top" && swipeable && (
          <div
            aria-hidden="true"
            className="mx-auto -mt-2 mb-2 h-1.5 w-11 shrink-0 rounded-full bg-foreground/20"
          />
        )}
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
