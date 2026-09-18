class EmailClient:
    async def send_invitation(self, *, recipient: str, invitation_url: str) -> None:
        raise NotImplementedError("Connect the selected email service here")

