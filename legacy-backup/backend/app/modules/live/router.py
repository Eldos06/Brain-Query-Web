from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()


@router.websocket("/groups/{group_id}")
async def group_events(websocket: WebSocket, group_id: str) -> None:
    await websocket.accept()
    try:
        while True:
            message = await websocket.receive_json()
            await websocket.send_json({"groupId": group_id, "event": "echo", "payload": message})
    except WebSocketDisconnect:
        return

