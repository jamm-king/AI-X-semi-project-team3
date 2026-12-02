import datetime as dt
from sqlalchemy import select
from app.enums import LogTarget, LogType
from app.models import UserLog
from app.repositories.base import BaseRepository


class UserLogRepository(BaseRepository[UserLog]):
    model = UserLog

    def record(self, user_id:int, target: LogTarget, type: LogType)->UserLog:
        with self._transaction():
            log = UserLog(user_id = user_id, target = target,
                          type = type, created_at = dt.datetime.now())
            self.session.add(log)
            self.session.flush()
        return log

    def list_by_user(self, user_id: int)-> list[UserLog]:
        stmt = (select(UserLog).where(UserLog.user_id==user_id).order_by(UserLog.id.desc()))
        return list(self.session.scalars(stmt))
        