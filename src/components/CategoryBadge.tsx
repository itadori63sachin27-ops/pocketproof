import React from 'react';
import { Category } from '../data/repository';
import {
  Utensils,
  Car,
  GraduationCap,
  ShoppingBag,
  Home,
  Film,
  Package,
} from 'lucide-react';

interface CategoryBadgeProps {
  category: Category;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export const CATEGORY_ICONS: Record<Category, React.ElementType> = {
  Food: Utensils,
  Travel: Car,
  College: GraduationCap,
  Shopping: ShoppingBag,
  'Rent/Hostel': Home,
  Fun: Film,
  Other: Package,
};

export const CATEGORY_COLORS: Record<Category, { bg: string; text: string; border: string }> = {
  Food: { bg: 'bg-orange-50 text-orange-700', text: 'text-orange-700', border: 'border-orange-200' },
  Travel: { bg: 'bg-blue-50 text-blue-700', text: 'text-blue-700', border: 'border-blue-200' },
  College: { bg: 'bg-indigo-50 text-indigo-700', text: 'text-indigo-700', border: 'border-indigo-200' },
  Shopping: { bg: 'bg-pink-50 text-pink-700', text: 'text-pink-700', border: 'border-pink-200' },
  'Rent/Hostel': { bg: 'bg-emerald-50 text-emerald-700', text: 'text-emerald-700', border: 'border-emerald-200' },
  Fun: { bg: 'bg-purple-50 text-purple-700', text: 'text-purple-700', border: 'border-purple-200' },
  Other: { bg: 'bg-gray-100 text-gray-700', text: 'text-gray-700', border: 'border-gray-200' },
};

export const CategoryBadge: React.FC<CategoryBadgeProps> = ({
  category,
  size = 'md',
  showIcon = true,
}) => {
  const Icon = CATEGORY_ICONS[category] || Package;
  const colors = CATEGORY_COLORS[category] || CATEGORY_COLORS.Other;

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5 font-medium',
    lg: 'text-sm px-3 py-1.5 gap-2 font-medium',
  };

  const iconSizes = {
    sm: 12,
    md: 14,
    lg: 16,
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border ${colors.bg} ${colors.border} ${sizeClasses[size]}`}
    >
      {showIcon && <Icon size={iconSizes[size]} />}
      <span>{category}</span>
    </span>
  );
};
