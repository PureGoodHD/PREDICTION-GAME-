using System.Collections.Concurrent;
using System.Text.Json;
using System.Threading.Channels;

namespace HandOfDoom.Api.Realtime;

public sealed record OracleEvent(string Name, object Data, DateTimeOffset At)
{
    public string ToSse()
    {
        var json = JsonSerializer.Serialize(new { data = Data, at = At }, JsonOptions);
        return $"event: {Name}\ndata: {json}\n\n";
    }

    public static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
}

public sealed class OracleEventHub
{
    private readonly ConcurrentDictionary<Guid, Channel<OracleEvent>> _subscribers = new();

    public int SubscriberCount => _subscribers.Count;

    public (Guid Id, ChannelReader<OracleEvent> Reader) Subscribe()
    {
        var id = Guid.NewGuid();
        var channel = Channel.CreateBounded<OracleEvent>(new BoundedChannelOptions(64)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false
        });
        _subscribers[id] = channel;
        return (id, channel.Reader);
    }

    public void Unsubscribe(Guid id)
    {
        if (_subscribers.TryRemove(id, out var channel)) channel.Writer.TryComplete();
    }

    public void Publish(string name, object data)
    {
        var value = new OracleEvent(name, data, DateTimeOffset.UtcNow);
        foreach (var channel in _subscribers.Values)
        {
            channel.Writer.TryWrite(value);
        }
    }
}
