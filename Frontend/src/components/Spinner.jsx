const Spinner = ({ label = "Loading", size = 20 }) => (
    <span className="spinner" role="status" aria-label={label} style={{ width: size, height: size }} />
)

export const FullPageLoader = ({ message = "Loading..." }) => (
    <main className="fullpage-loader" aria-busy="true">
        <Spinner size={36} label={message} />
        <p>{message}</p>
    </main>
)

export default Spinner
