import datetime as dt
from sqlalchemy import select
from app.enums import LogTarget, LogType
from app.models import User
from app.passwords import hash_password
from app.repositories.base import BaseRepository
from app.repositories.inputs import UserCreate

class UserRepository(BaseRepository[User]):
    model = User
    log_target = LogTarget.USER

    def find_by_email(self, email: str) -> User | None:
        return self.session.scalar(select(User).where(User.email == email))

    def create(self, data: UserCreate) -> User:
        with self._transaction():
            if self.find_by_email(data.email) is not None:
                raise ValueError("이미 가입된 이메일입니다.")
            user = User(
                email=data.email,
                password=hash_password(data.password),
                created_at=dt.datetime.now(),)
            self.session.add(user)
            self.session.flush()
            self._log(LogType.ADD, user_id=self.user_id or user.id)
        return user