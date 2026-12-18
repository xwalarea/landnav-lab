import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Crown } from 'lucide-react';
import {
  ALL_PRINT_PAPER_SIZES,
  PRINT_PAPER_SPECS_MM,
  type PrintPaperSize,
} from '../utils/printLayoutSpec';

interface PaperSizeDropdownProps {
  value: PrintPaperSize;
  isProActive: boolean;
  onSelect: (size: PrintPaperSize) => void;
  triggerTestId?: string;
  optionTestIdPrefix?: string;
  triggerClassName?: string;
  showDimensionsInMenu?: boolean;
  fullWidthTrigger?: boolean;
}

interface MenuPosition {
  left: number;
  top?: number;
  bottom?: number;
  minWidth: number;
  openUpward: boolean;
}

export const PaperSizeDropdown: React.FC<PaperSizeDropdownProps> = ({
  value,
  isProActive,
  onSelect,
  triggerTestId = 'print-paper-size-dropdown-btn',
  optionTestIdPrefix = 'print-paper-option',
  triggerClassName = '',
  showDimensionsInMenu = true,
  fullWidthTrigger = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const estimatedMenuHeight = 148;
    const minMenuWidth = Math.max(rect.width, 168);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;
    const clampedLeft = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - minMenuWidth - 8)
    );

    setMenuPos({
      left: clampedLeft,
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
      minWidth: minMenuWidth,
      openUpward,
    });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleReposition = () => updateMenuPosition();

    const handlePointerDownOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (containerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('mousedown', handlePointerDownOutside, true);
    document.addEventListener('touchstart', handlePointerDownOutside, true);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('mousedown', handlePointerDownOutside, true);
      document.removeEventListener('touchstart', handlePointerDownOutside, true);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, updateMenuPosition]);

  const activeSpec = PRINT_PAPER_SPECS_MM[value] || PRINT_PAPER_SPECS_MM.A4;

  const menuContent =
    isOpen && menuPos ? (
      <div
        ref={menuRef}
        role="listbox"
        aria-label="Pilih Ukuran Kertas"
        data-testid={`${optionTestIdPrefix}-menu`}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          left: `${menuPos.left}px`,
          top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
          bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
          minWidth: `${menuPos.minWidth}px`,
          zIndex: 99999,
        }}
        className="bg-slate-950 border border-amber-400/80 rounded-xl p-1 shadow-2xl flex flex-col gap-0.5 text-xs text-slate-100"
      >
        {ALL_PRINT_PAPER_SIZES.map((pSize) => {
          const spec = PRINT_PAPER_SPECS_MM[pSize];
          const isSelected = value === pSize;
          const showCrown = spec.isProOnly;
          const isLocked = spec.isProOnly && !isProActive;

          return (
            <button
              key={pSize}
              type="button"
              role="option"
              aria-selected={isSelected}
              data-testid={`${optionTestIdPrefix}-${pSize.toLowerCase()}`}
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                onSelect(pSize);
              }}
              className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-amber-500 text-slate-950 font-extrabold shadow-2xs'
                  : 'text-slate-100 hover:bg-slate-800/90 font-semibold'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="font-bold">{pSize}</span>
                {showDimensionsInMenu && (
                  <span
                    className={`text-[10px] font-mono ${
                      isSelected ? 'text-slate-900/80' : 'text-slate-400'
                    }`}
                  >
                    {spec.shortMm}×{spec.longMm}
                  </span>
                )}
                {showCrown && (
                  <Crown
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-slate-950' : 'text-amber-400'
                    }`}
                  />
                )}
              </span>
              <span className="flex items-center gap-1 shrink-0">
                {isLocked && !isSelected && (
                  <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40">
                    PRO
                  </span>
                )}
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
              </span>
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <div
      ref={containerRef}
      className={`relative ${fullWidthTrigger ? 'w-full' : 'shrink-0'}`}
    >
      <button
        ref={triggerRef}
        type="button"
        data-testid={triggerTestId}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Ukuran Kertas: ${activeSpec.id}`}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className={`px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-300 text-slate-950 font-extrabold text-[11px] flex items-center justify-between gap-1 shadow-md border border-amber-300 transition-colors cursor-pointer whitespace-nowrap ${
          fullWidthTrigger ? 'w-full' : ''
        } ${triggerClassName}`}
      >
        <span className="flex items-center gap-1">
          <span>{activeSpec.id}</span>
          {activeSpec.isProOnly && (
            <Crown aria-hidden="true" className="w-3 h-3 text-slate-950 shrink-0" />
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {typeof document !== 'undefined' && menuContent
        ? createPortal(menuContent, document.body)
        : menuContent}
    </div>
  );
};
