async def auth(client, email):
    await client.post("/auth/register", json={"email": email, "password": "password"})
    response = await client.post("/auth/jwt/login", data={"username": email, "password": "password"})
    headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
    me = await client.get("/users/me", headers=headers)
    return headers, me.json()["id"]


async def setup_conversation(client):
    a_headers, _ = await auth(client, "a@test.com")
    b_headers, b_id = await auth(client, "b@test.com")
    response = await client.post("/conversation", params={"other_id": b_id}, headers=a_headers)
    return a_headers, b_headers, response.json()["conversation_id"]


async def test_send_and_read_messages(client):
    a_headers, b_headers, conv_id = await setup_conversation(client)
    response = await client.post(f"/conversations/{conv_id}/messages", json={"content": "hej"}, headers=a_headers)
    assert response.status_code == 201
    a_id = (await client.get("/users/me", headers=a_headers)).json()["id"]

    response = await client.get(f"/conversations/{conv_id}/messages", headers=b_headers)
    assert response.status_code == 200
    [message] = response.json()
    assert message["content"] == "hej"
    assert message["sender_id"] == a_id
    assert message["created_at"]


async def test_outsider_gets_404(client):
    _, _, conv_id = await setup_conversation(client)
    c_headers, _ = await auth(client, "c@test.com")
    response = await client.post(f"/conversations/{conv_id}/messages", json={"content": "hej"}, headers=c_headers)
    assert response.status_code == 404
    response = await client.get(f"/conversations/{conv_id}/messages", headers=c_headers)
    assert response.status_code == 404


async def test_empty_message_rejected(client):
    a_headers, _, conv_id = await setup_conversation(client)
    response = await client.post(f"/conversations/{conv_id}/messages", json={"content": ""}, headers=a_headers)
    assert response.status_code == 422


async def test_unread_count_and_mark_read(client):
    a_headers, b_headers, conv_id = await setup_conversation(client)
    for text in ["1", "2", "3"]:
        await client.post(f"/conversations/{conv_id}/messages", json={"content": text}, headers=a_headers)

    [conv] = (await client.get("/conversations", headers=b_headers)).json()
    assert conv["unread"] == 3
    assert conv["last_message"]["content"] == "3"

    # own messages never count as unread
    [conv] = (await client.get("/conversations", headers=a_headers)).json()
    assert conv["unread"] == 0

    response = await client.post(f"/conversations/{conv_id}/read", headers=b_headers)
    assert response.status_code == 204
    [conv] = (await client.get("/conversations", headers=b_headers)).json()
    assert conv["unread"] == 0

    await client.post(f"/conversations/{conv_id}/messages", json={"content": "4"}, headers=a_headers)
    [conv] = (await client.get("/conversations", headers=b_headers)).json()
    assert conv["unread"] == 1


async def test_empty_conversation_listed(client):
    a_headers, _, _ = await setup_conversation(client)
    [conv] = (await client.get("/conversations", headers=a_headers)).json()
    assert conv["last_message"] is None
    assert conv["unread"] == 0
