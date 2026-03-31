from app.models.cdm_message import CDMMessage


def save_cdm(db, packet):
    row = CDMMessage(**packet)

    db.add(row)
    db.commit()
    db.refresh(row)

    return row