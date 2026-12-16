// The rider's wallet. No balance is stored: it is always worked out from approved jobs and approved
// withdrawals, so it can never drift out of sync with the job data.
import { JOB_STATUS, WITHDRAWAL_POLICY, WITHDRAWAL_STATUS } from '../../../config/rider.js';
import { Job } from '../../../shared/models/Job.js';
import { Withdrawal } from '../../../shared/models/Withdrawal.js';
import { ApiError } from '../utils/ApiError.js';

const { PENDING, APPROVED } = WITHDRAWAL_STATUS;
const HISTORY_LIMIT = 30;
const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

const sumOf = async (Model, match, field) => {
    const [row] = await Model.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: `$${field}` } } }]);
    return row?.total ?? 0;
};

async function getBalances(servicemanId) {
    const [earned, withdrawn, held] = await Promise.all([
        sumOf(Job, { serviceman: servicemanId, status: JOB_STATUS.APPROVED }, 'payout'),
        sumOf(Withdrawal, { serviceman: servicemanId, status: APPROVED }, 'amount'),
        sumOf(Withdrawal, { serviceman: servicemanId, status: PENDING }, 'amount'),
    ]);
    const balance = earned - withdrawn; // debited only when the admin approves
    return { earned, withdrawn, held, balance, available: balance - held };
}

export async function getWallet(servicemanId) {
    const [balances, jobs, withdrawals] = await Promise.all([
        getBalances(servicemanId),
        Job.find(
            { serviceman: servicemanId, status: JOB_STATUS.APPROVED },
            'jobCode serviceName payout settledAt customerDecision completedAt updatedAt'
        )
            .sort({ updatedAt: -1 })
            .limit(HISTORY_LIMIT)
            .lean(),
        Withdrawal.find({ serviceman: servicemanId }).sort({ createdAt: -1 }).limit(HISTORY_LIMIT).lean(),
    ]);

    const transactions = [
        ...jobs.map((j) => ({
            id: String(j._id),
            kind: 'earning',
            title: j.serviceName ?? 'Completed job',
            subtitle: j.jobCode,
            amount: j.payout ?? 0,
            at: j.settledAt ?? j.customerDecision?.decidedAt ?? j.completedAt ?? j.updatedAt,
        })),
        ...withdrawals.map((w) => ({
            id: String(w._id),
            kind: 'withdrawal',
            title: 'Withdrawal',
            subtitle: w.note ?? '',
            amount: w.amount,
            status: w.status,
            at: w.decidedAt ?? w.createdAt,
        })),
    ]
        .sort((a, b) => new Date(b.at) - new Date(a.at))
        .slice(0, HISTORY_LIMIT);

    return { ...balances, minAmount: WITHDRAWAL_POLICY.minAmount, hasPending: balances.held > 0, transactions };
}

export async function requestWithdrawal(servicemanId, amount) {
    const { minAmount } = WITHDRAWAL_POLICY;
    if (amount < minAmount) throw new ApiError(400, `Minimum withdrawal is ${rupees(minAmount)}`);

    const { available, held } = await getBalances(servicemanId);
    if (held > 0) throw new ApiError(409, 'You already have a withdrawal waiting for approval');
    if (amount > available) throw new ApiError(409, `You can withdraw up to ${rupees(available)}`);

    try {
        return await Withdrawal.create({ serviceman: servicemanId, amount });
    } catch (err) {
        if (err.code === 11000) throw new ApiError(409, 'You already have a withdrawal waiting for approval');
        throw err;
    }
}

// Used by the admin portal. Approving is what debits the wallet (see getBalances).
export async function decideWithdrawal(id, { decision, note }, adminName) {
    const withdrawal = await Withdrawal.findOneAndUpdate(
        { _id: id, status: PENDING },
        { status: decision, decidedBy: adminName, decidedAt: new Date(), note },
        { returnDocument: 'after' }
    );
    if (!withdrawal) throw new ApiError(409, 'This request was already decided');
    return withdrawal;
}