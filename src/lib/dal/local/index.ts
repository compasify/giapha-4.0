// Aggregate LocalDAL — implement DALInterface dùng Prisma (DATA_MODE=local)
import type { DALInterface } from '../types'
import { lineagesLocalDal } from './lineages-local-dal'
import { personsLocalDal } from './persons-local-dal'
import { relationshipsLocalDal } from './relationships-local-dal'
import { eventsLocalDal } from './events-local-dal'
import { branchesLocalDal } from './branches-local-dal'
import { mediaLocalDal } from './media-local-dal'
import { fundEntriesLocalDal } from './fund-entries-local-dal'
import { announcementsLocalDal } from './announcements-local-dal'
import { commentsLocalDal } from './comments-local-dal'
import { auditLogsLocalDal } from './audit-logs-local-dal'

export const localDal: DALInterface = {
    lineages: lineagesLocalDal,
    persons: personsLocalDal,
    relationships: relationshipsLocalDal,
    events: eventsLocalDal,
    branches: branchesLocalDal,
    media: mediaLocalDal,
    fundEntries: fundEntriesLocalDal,
    announcements: announcementsLocalDal,
    comments: commentsLocalDal,
    auditLogs: auditLogsLocalDal,
}
