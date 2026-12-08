'use client';

import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
    <div className="space-y-1.5">
      <h1 className="text-[28px] sm:text-[34px] font-semibold text-[#202522] tracking-tight leading-[1.18]">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm sm:text-[15px] text-[#68716B] max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

interface StatusPillProps {
  label: string;
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'error';
}

const TONE_MAP: Record<NonNullable<StatusPillProps['tone']>, string> = {
  neutral: 'bg-[#F1F3EF] text-[#202522] border-[#E2E6E1]',
  accent: 'bg-[#E7EDE8] text-[#29483C] border-[#C8D6CD]',
  success: 'bg-[#E7EDE8] text-[#39734F] border-[#C5DBC9]',
  warning: 'bg-[#FBF3E6] text-[#A66B24] border-[#EAD6B3]',
  error: 'bg-[#F9EBEB] text-[#B54747] border-[#E7C6C6]',
};

export const StatusPill: React.FC<StatusPillProps> = ({ label, tone = 'neutral' }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium border ${TONE_MAP[tone]}`}
  >
    {label}
  </span>
);

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => (
  <div className="bg-white rounded-xl border border-[#E2E6E1] p-10 text-center max-w-lg mx-auto space-y-3">
    {icon && (
      <div className="w-11 h-11 rounded-xl bg-[#F1F3EF] text-[#365B4D] flex items-center justify-center mx-auto">
        {icon}
      </div>
    )}
    <h3 className="text-base font-semibold text-[#202522]">{title}</h3>
    <p className="text-sm text-[#68716B] leading-relaxed">{description}</p>
    {action && <div className="pt-2 flex items-center justify-center gap-2.5">{action}</div>}
  </div>
);
