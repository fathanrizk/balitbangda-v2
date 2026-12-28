import React from 'react';

const StatCard = ({ iconName, title, value, iconBgClass, iconTextClass }) => {
    return (
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex items-center gap-3.5 sm:gap-5">
            <div className={`size-11 sm:size-14 shrink-0 rounded-xl sm:rounded-2xl flex items-center justify-center ${iconBgClass} ${iconTextClass}`}>
                <span className="material-symbols-outlined text-2xl sm:text-3xl">{iconName}</span>
            </div>
            <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 truncate">{title}</p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">{value}</h3>
            </div>
        </div>
    );
};

export default StatCard;
