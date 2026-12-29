// ============================================================
// Valid/Ready Handshake DUT — Synthesizable RTL
// Bound externally by protocol_checker_sva_tb.sv without editing RTL
// ============================================================
module handshake_dut (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       req,
    input  logic [7:0] din,
    input  logic       s_ready,
    output logic       m_valid,
    output logic [7:0] m_data
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            m_valid <= 1'b0;
            m_data  <= 8'h00;
        end else if (!m_valid && req) begin
            m_valid <= 1'b1;
            m_data  <= din;
        end else if (m_valid && s_ready) begin
            m_valid <= 1'b0;
        end
    end
endmodule
