// Creates a test job for a serviceman so you can try the photo flow before the customer portal exists.
//   npm run seed:job -- OM-SM-1001
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { JOB_STATUS } from '../config/constants.js';
import { Job } from '../models/Job.js';
import { toPoint } from '../models/pointSchema.js';
import { Serviceman } from '../models/Serviceman.js';
import { generateJobCode } from '../utils/idGenerator.js';

const staffId = process.argv[2];
if (!staffId) {
  console.error('Usage: npm run seed:job -- <staffId>   e.g. OM-SM-1001');
  process.exit(1);
}

await connectDB();
const serviceman = await Serviceman.findOne({ staffId: staffId.toUpperCase() });
if (!serviceman) {
  console.error(`No serviceman with id ${staffId}`);
  process.exit(1);
}

const job = await Job.create({
  jobCode: await generateJobCode(),
  serviceman: serviceman._id,
  customer: { name: 'Test Customer', phone: '+919999900000' },
  vehicle: { vehicleType: 'sedan', make: 'Honda', model: 'City', color: 'White', plateNumber: 'DL01AB1234' },
  serviceName: 'Exterior wash',
  scheduledAt: new Date(Date.now() + 60 * 60 * 1000),
  serviceLocation: { address: 'Test address, Delhi', point: toPoint(28.6139, 77.209) },
  status: JOB_STATUS.ASSIGNED,
});

console.log(`Created job ${job.jobCode} (id: ${job._id}) for ${serviceman.name}`);
await mongoose.disconnect();
