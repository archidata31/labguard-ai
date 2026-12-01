
from getpass import getpass

from backend.app.core.database import Base, engine, SessionLocal
from backend.app.core.security import hash_password
from backend.app.models import User, Laboratory, Equipment, AIUsage, TokenSession


def create_admin():
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        email = input("Enter admin email: ").strip().lower()
        full_name = input("Enter admin full name: ").strip()

        if not email or not full_name:
            print("Email and name are required.")
            return

        existing_user = db.query(User).filter(
            User.email == email
        ).first()

        if existing_user:
            print("An account with this email already exists.")
            return

        password = getpass("Create password (minimum 12 characters): ")
        confirm_password = getpass("Confirm password: ")

        if len(password) < 12 or len(password) > 128:
            print("Password must be between 12 and 128 characters.")
            return

        if password != confirm_password:
            print("Passwords do not match.")
            return

        admin = User(
            email=email,
            full_name=full_name,
            hashed_password=hash_password(password),
            is_active=True
        )

        db.add(admin)
        db.commit()

        print("\nAdmin account created successfully!")

    except Exception as error:
        db.rollback()
        print("Error creating admin:", error)

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
