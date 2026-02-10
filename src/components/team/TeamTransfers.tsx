import Link from "next/link";
import { SafeImage } from "@/components/common/SafeImage";
import { useState } from "react";
import { ArrowLeftRight, ArrowRight, Calendar, Coins, RefreshCcw, Shield, User } from "lucide-react";
import { getTeamCrest, getRemoteTeamCrest } from "@/utils/assets";

interface TeamTransfersProps {
    team: any;
    teamColor: string;
    leagueId: string;
}

type TransferType = 'Players in' | 'Players out' | 'Contract extension';


function TeamLogo({ src, alt, isFreeAgent }: { src: string; alt: string; isFreeAgent: boolean }) {
    const [imgError, setImgError] = useState(false);

    if (isFreeAgent || imgError) {
        return <Shield className="w-4 h-4 text-gray-400" />;
    }

    return (
        <img
            src={src}
            alt={alt}
            className="w-full h-full object-contain p-0.5"
            onError={() => setImgError(true)}
        />
    );
}


function PlayerImage({ src, alt }: { src: string; alt: string }) {
    const [imgError, setImgError] = useState(false);

    if (imgError) {
        return <User className="w-full h-full text-gray-300 p-2" />;
    }

    return (
        <img
            src={src}
            alt={alt}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
        />
    );
}

export function TeamTransfers({ team, teamColor, leagueId }: TeamTransfersProps) {
    const transferData = team.transfers?.data || {};
    const [activeTab, setActiveTab] = useState<TransferType>('Players in');

    const tabs: { key: TransferType; label: string }[] = [
        { key: 'Players in', label: 'Arrivals' },
        { key: 'Players out', label: 'Departures' },
        { key: 'Contract extension', label: 'Contract extensions' },
    ];

    const currentData = transferData[activeTab] || [];

    const formatDate = (dateString: string) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('en-GB', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const formatFee = (feeObj: any) => {
        if (!feeObj) return '-';
        if (feeObj.value) {
            return new Intl.NumberFormat('en-GB', {
                style: 'currency',
                currency: 'EUR',
                maximumFractionDigits: 1,
                notation: 'compact'
            }).format(feeObj.value);
        }
        return feeObj.feeText || feeObj.localizedFeeText || '-';
    };

    return (
        <div className="space-y-6">
            {/* Tabs */}
            <div className="flex overflow-x-auto pb-2 gap-2 scrollbar-hide">
                {tabs.map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wide whitespace-nowrap transition-all border ${activeTab === tab.key
                            ? 'text-white border-transparent shadow-md'
                            : 'text-gray-500 bg-white border-gray-200 hover:bg-gray-50'
                            }`}
                        style={{
                            backgroundColor: activeTab === tab.key ? (teamColor || '#000') : undefined
                        }}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left min-w-[800px]">
                        <thead>
                            <tr className="border-b border-gray-50 bg-gray-50/50">
                                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Player</th>
                                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Fee</th>
                                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">
                                    {activeTab === 'Players in' ? 'From' : activeTab === 'Players out' ? 'To' : 'Club'}
                                </th>
                                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Contract</th>
                                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Market Value</th>
                                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Date</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {currentData.map((item: any, idx: number) => (
                                <tr key={`${item.playerId}-${idx}`} className="hover:bg-gray-50/50 transition-colors group">
                                    {/* Player Info */}
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <Link href={`/player/${item.playerId}`} className="flex-shrink-0 group/img">
                                                <div className="w-10 h-10 rounded-full bg-gray-100 overflow-hidden border border-gray-200 group-hover/img:border-[var(--team-color)] transition-colors relative" style={{ '--team-color': teamColor } as any}>
                                                    <PlayerImage
                                                        src={`https://images.fotmob.com/image_resources/playerimages/${item.playerId}.png`}
                                                        alt={item.name}
                                                    />
                                                </div>
                                            </Link>
                                            <div>
                                                <Link href={`/player/${item.playerId}`} className="text-sm font-bold text-gray-900 group-hover:text-[var(--team-color)] transition-colors hover:underline decoration-2 underline-offset-2" style={{ '--team-color': teamColor } as any}>
                                                    {item.name}
                                                </Link>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-gray-100 px-1.5 py-0.5 rounded">
                                                        {item.position?.label || '-'}
                                                    </span>
                                                    <span className="text-[10px] font-medium text-gray-400">
                                                        {item.age ? `${item.age} years` : ''}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </td>

                                    {/* Fee (Suma fichaje) */}
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex flex-col items-end">
                                            {(!item.onLoan || item.fee?.value) && (
                                                <span className={`text-sm font-black ${item.fee?.value ? 'text-gray-900' : 'text-gray-400'}`}>
                                                    {formatFee(item.fee)}
                                                </span>
                                            )}
                                            {item.onLoan && (
                                                <span className="text-[9px] font-bold uppercase tracking-wider text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded mt-1">
                                                    On Loan
                                                </span>
                                            )}
                                        </div>
                                    </td>

                                    {/* Club Info (De/A) */}
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col items-center justify-center gap-1">
                                            {(() => {
                                                if (activeTab === 'Contract extension') {
                                                    return (
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-6 h-6 rounded-full bg-gray-50 p-0.5 border border-gray-100 relative flex items-center justify-center">
                                                                <SafeImage
                                                                    src={getTeamCrest(leagueId, team.details.name, team.details.id)}
                                                                    fallbackSrc={getRemoteTeamCrest(team.details.id)}
                                                                    alt={team.details.name}
                                                                    className="w-full h-full object-contain p-0.5"
                                                                />
                                                            </div>
                                                            <span className="text-xs font-semibold text-gray-700">{team.details.name}</span>
                                                        </div>
                                                    );
                                                }

                                                const clubName = activeTab === 'Players in' ? (item.fromClub || '-') : (item.toClub || '-');
                                                const clubId = activeTab === 'Players in' ? item.fromClubId : item.toClubId;
                                                const isFreeAgent = clubName === 'Free agent';

                                                const content = (
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-6 h-6 rounded-full bg-gray-50 p-0.5 border border-gray-100 relative flex items-center justify-center">
                                                            <TeamLogo
                                                                src={`https://images.fotmob.com/image_resources/logo/teamlogo/${clubId}.png`}
                                                                alt={clubName}
                                                                isFreeAgent={isFreeAgent}
                                                            />
                                                        </div>
                                                        <span className="text-xs font-semibold text-gray-700">{clubName}</span>
                                                    </div>
                                                );

                                                if (isFreeAgent || !clubId) {
                                                    return content;
                                                }

                                                return (
                                                    <Link href={`/team/${clubId}?league=${leagueId}`} className="hover:opacity-80 transition-opacity">
                                                        {content}
                                                    </Link>
                                                );
                                            })()}
                                        </div>
                                    </td>

                                    {/* Contract (Contrato) */}
                                    <td className="px-6 py-4 text-right">
                                        <span className="text-xs font-medium text-gray-600">
                                            {formatDate(item.toDate)}
                                        </span>
                                    </td>

                                    {/* Market Value (Valor de transferencia) */}
                                    <td className="px-6 py-4 text-right">
                                        <span className="text-xs font-bold text-gray-600">
                                            {item.marketValue ? new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR', notation: 'compact' }).format(item.marketValue) : '-'}
                                        </span>
                                    </td>

                                    {/* Date (Fecha) */}
                                    <td className="px-6 py-4 text-right">
                                        <span className="text-xs font-medium text-gray-500">
                                            {formatDate(item.transferDate)}
                                        </span>
                                    </td>
                                </tr>
                            ))}

                            {currentData.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center">
                                        <div className="flex flex-col items-center gap-3">
                                            <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center text-gray-300">
                                                <Calendar size={20} />
                                            </div>
                                            <p className="text-sm font-medium text-gray-400">No data for {tabs.find(t => t.key === activeTab)?.label.toLowerCase()}</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
