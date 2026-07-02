from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..services.live_service import live_service

router = APIRouter(prefix="/api")


@router.get("/live/session")
async def current_session():
    return live_service.get_state().get("session")


@router.websocket("/live/ws")
async def live_ws(websocket: WebSocket):
    await websocket.accept()
    live_service.subscribe(websocket)
    await websocket.send_json(live_service.get_state())
    try:
        while True:
            await websocket.receive_text()
    except Exception:
        pass
    finally:
        live_service.unsubscribe(websocket)
